//! Default gateway of this machine, read from the OS routing table. Best effort: any failure is
//! `None` and the classifier falls back to the usual router addresses.

use std::net::Ipv4Addr;

fn usable(ip: Ipv4Addr) -> Option<String> {
    (ip.is_private() && !ip.is_unspecified()).then(|| ip.to_string())
}

/// `/proc/net/route`: destination and gateway are native-endian hex, tab separated.
#[cfg(any(target_os = "linux", target_os = "android", test))]
fn parse_proc_route(table: &str) -> Option<String> {
    table.lines().skip(1).find_map(|line| {
        let cols: Vec<&str> = line.split_whitespace().collect();
        let (dest, gateway, mask) = (cols.get(1)?, cols.get(2)?, cols.get(7)?);
        if *dest != "00000000" || *mask != "00000000" {
            return None;
        }
        let raw = u32::from_str_radix(gateway, 16).ok()?;
        usable(Ipv4Addr::from(raw.to_le_bytes()))
    })
}

/// `route print -4 0.0.0.0`: the row shape is the same in every Windows language.
#[cfg(any(windows, test))]
fn parse_route_print(out: &str) -> Option<String> {
    out.lines().find_map(|line| {
        let cols: Vec<&str> = line.split_whitespace().collect();
        match cols.as_slice() {
            ["0.0.0.0", "0.0.0.0", gateway, ..] => usable(gateway.parse().ok()?),
            _ => None,
        }
    })
}

/// `route -n get default` on macOS.
#[cfg(any(target_os = "macos", test))]
fn parse_route_get(out: &str) -> Option<String> {
    out.lines()
        .find_map(|l| l.trim().strip_prefix("gateway:"))
        .and_then(|v| v.trim().parse().ok())
        .and_then(usable)
}

pub fn default_gateway() -> Option<String> {
    #[cfg(any(target_os = "linux", target_os = "android"))]
    {
        parse_proc_route(&std::fs::read_to_string("/proc/net/route").ok()?)
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        let out = std::process::Command::new("route")
            .args(["print", "-4", "0.0.0.0"])
            .creation_flags(0x0800_0000) // CREATE_NO_WINDOW
            .output()
            .ok()?;
        parse_route_print(&String::from_utf8_lossy(&out.stdout))
    }
    #[cfg(target_os = "macos")]
    {
        let out = std::process::Command::new("route")
            .args(["-n", "get", "default"])
            .output()
            .ok()?;
        parse_route_get(&String::from_utf8_lossy(&out.stdout))
    }
    #[cfg(not(any(
        target_os = "linux",
        target_os = "android",
        target_os = "macos",
        windows
    )))]
    {
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_default_route_from_proc() {
        let table = "Iface\tDestination\tGateway \tFlags\tRefCnt\tUse\tMetric\tMask\t\tMTU\tWindow\tIRTT\n\
            wlan0\t0001A8C0\t00000000\t0001\t0\t0\t600\t00FFFFFF\t0\t0\t0\n\
            wlan0\t00000000\tFE01A8C0\t0003\t0\t0\t600\t00000000\t0\t0\t0\n";
        assert_eq!(parse_proc_route(table), Some("192.168.1.254".into()));
        assert_eq!(parse_proc_route(""), None);
        assert_eq!(parse_proc_route("Iface\nbroken row"), None);
    }

    #[test]
    fn reads_the_default_route_from_windows_in_any_language() {
        let out = "Rotas ativas:\r\nEndereço de rede          Máscara   Ender. gateway       Interface   Custo\r\n          0.0.0.0          0.0.0.0      192.168.0.1     192.168.0.23     35\r\n";
        assert_eq!(parse_route_print(out), Some("192.168.0.1".into()));
        assert_eq!(
            parse_route_print("  0.0.0.0  0.0.0.0  On-link  10.0.0.2  5"),
            None
        );
    }

    #[test]
    fn reads_the_default_route_from_macos() {
        let out = "   route to: default\ndestination: default\n    gateway: 10.0.0.1\n  interface: en0\n";
        assert_eq!(parse_route_get(out), Some("10.0.0.1".into()));
        assert_eq!(parse_route_get("gateway: fe80::1%en0"), None);
    }

    #[test]
    fn a_public_gateway_is_never_reported() {
        assert_eq!(
            parse_route_print(" 0.0.0.0 0.0.0.0 8.8.8.8 10.0.0.2 5"),
            None
        );
    }
}
