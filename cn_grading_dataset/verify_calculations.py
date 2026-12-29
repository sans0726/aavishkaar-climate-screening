import ipaddress

print("=== Q02: CRC Verification ===")
def mod2div(dividend: str, divisor: str) -> str:
    pick = len(divisor)
    tmp = dividend[0:pick]
    while pick < len(dividend):
        if tmp[0] == "1":
            xor_res = "".join("0" if a == b else "1" for a, b in zip(divisor, tmp))
        else:
            xor_res = "".join("0" if a == b else "1" for a, b in zip("0" * len(divisor), tmp))
        tmp = xor_res[1:] + dividend[pick]
        pick += 1
    if tmp[0] == "1":
        xor_res = "".join("0" if a == b else "1" for a, b in zip(divisor, tmp))
    else:
        xor_res = "".join("0" if a == b else "1" for a, b in zip("0" * len(divisor), tmp))
    return xor_res[1:]

msg = "110101"
gen = "1011"  # x^3 + x + 1
appended = msg + "0" * (len(gen) - 1)
rem = mod2div(appended, gen)
tx = msg + rem
rx = "110101100"
rx_rem = mod2div(rx, gen)
tx_check = mod2div(tx, gen)
assert tx_check == "000"
print(f"Msg={msg}, Gen={gen}, Appended={appended}")
print(f"Computed Remainder={rem}, Correct TX Frame={tx}, TX Check Rem={tx_check}")
print(f"Observed RX Frame={rx}, RX Rem={rx_rem}, Accept={rx_rem == '000'}")

# Also verify an undetectable error pattern: flipping bits matching G(x) = 1011
err_pattern = "000001011"
corrupted_undetected = "".join("0" if a == b else "1" for a, b in zip(tx, err_pattern))
print(f"Example undetectable error {err_pattern} -> corrupted={corrupted_undetected}, rem={mod2div(corrupted_undetected, gen)}")

print("\n=== Q03: Ethernet Frame Padding ===")
hdr, payload, fcs, min_frame = 14, 40, 4, 64
total_unpadded = hdr + payload + fcs
padding = max(0, min_frame - total_unpadded)
print(f"Header={hdr} B, Payload={payload} B, FCS={fcs} B, Unpadded={total_unpadded} B, Padding needed={padding} B")

print("\n=== Q04: VLSM Subnetting ===")
base = ipaddress.IPv4Network("192.168.40.0/24")
print(f"Base: {base}, Total IPs={base.num_addresses}")
eq = list(base.subnets(new_prefix=26))
print("Equal /26 subnets:")
for s in eq:
    print(f"  {s} -> total={s.num_addresses}, usable={s.num_addresses - 2} (Lab A needs 100+1=101 IPs -> FAILS!)")

lab_a = ipaddress.IPv4Network("192.168.40.0/25")
lab_b = ipaddress.IPv4Network("192.168.40.128/26")
lab_c = ipaddress.IPv4Network("192.168.40.192/27")
rem_s = ipaddress.IPv4Network("192.168.40.224/27")
for name, net, req_hosts in [("Lab A", lab_a, 100), ("Lab B", lab_b, 50), ("Lab C", lab_c, 25), ("Unused", rem_s, 0)]:
    hosts = list(net.hosts())
    print(
        f"  {name}: {net} | mask={net.netmask} | total={net.num_addresses} | "
        f"usable={len(hosts)} | range={hosts[0]}-{hosts[-1]} | bcast={net.broadcast_address} | "
        f"req_with_gw={req_hosts + 1 if req_hosts else 0}"
    )

assert lab_a.num_addresses + lab_b.num_addresses + lab_c.num_addresses + rem_s.num_addresses == 256
# Verify pairwise disjoint
nets = [lab_a, lab_b, lab_c, rem_s]
for i in range(len(nets)):
    for j in range(i + 1, len(nets)):
        assert not nets[i].overlaps(nets[j])
print(f"Sum check OK = 256, all disjoint. Remaining unused subnet = {rem_s} ({rem_s.num_addresses} total / {rem_s.num_addresses - 2} usable host IPs).")
# Note: Also check unused IPs INSIDE allocated subnets:
unused_inside = (126 - 101) + (62 - 51) + (30 - 26)
print(f"Unused usable IPs inside allocated subnets: Lab A={126-101}, Lab B={62-51}, Lab C={30-26}, Total inside={unused_inside}")

print("\n=== Q07: TCP Reno cwnd / rwnd ===")
mss = 1000
rwnd_mss = 6  # 6000 B
ssthresh = 8  # MSS
cwnd = 1  # MSS
print(f"RTT 0 (Initial): cwnd={cwnd} MSS ({cwnd*mss} B), ssthresh={ssthresh} MSS, rwnd={rwnd_mss} MSS, eff_win={min(cwnd, rwnd_mss)} MSS ({min(cwnd, rwnd_mss)*mss} B)")
for rtt in range(1, 5):
    if cwnd < ssthresh:
        cwnd = cwnd * 2
        phase = "Slow Start"
    else:
        cwnd = cwnd + 1
        phase = "Congestion Avoidance"
    eff = min(cwnd, rwnd_mss)
    print(f"RTT {rtt} ({phase}): cwnd={cwnd} MSS ({cwnd*mss} B), eff_win={eff} MSS ({eff*mss} B)")

new_ssthresh = cwnd // 2  # floor(9 / 2) = 4 MSS
print(
    f"On triple dup ACK (from cwnd={cwnd} MSS): "
    f"new ssthresh = floor({cwnd}/2) = {new_ssthresh} MSS ({new_ssthresh*mss} B); "
    f"Reno Fast Recovery sets cwnd = ssthresh + 3 = {new_ssthresh+3} MSS ({(new_ssthresh+3)*mss} B) during recovery, "
    f"then cwnd = ssthresh = {new_ssthresh} MSS ({new_ssthresh*mss} B) on new ACK."
)

print("\n=== Q08: HTTP Non-Persistent vs Persistent ===")
rtt_ms = 40
n_objs = 1 + 5  # 1 HTML + 5 images
non_persist_rtts = n_objs * 2
persist_nonpipe_rtts = 1 + n_objs
print(f"Non-persistent HTTP/1.0 (sequential): {non_persist_rtts} RTT = {non_persist_rtts * rtt_ms} ms")
print(f"Persistent HTTP/1.1 (non-pipelined): {persist_nonpipe_rtts} RTT = {persist_nonpipe_rtts * rtt_ms} ms")
print(f"Saved: {non_persist_rtts - persist_nonpipe_rtts} RTT = {(non_persist_rtts - persist_nonpipe_rtts) * rtt_ms} ms")
