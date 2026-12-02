#!/usr/bin/env python3
"""Hand-written mutation run on the post-quantum checks of the v5.2 contracts.

Each mutant removes or weakens ONE security check in src/. The default Foundry suite must fail on every one
("killed"); a mutant that passes all tests would be a check no test protects. Sources are restored after each
mutant (and on any error). Read-only for the repo otherwise; nothing is deployed.

Usage (from contracts-v4/):  python3 script/mutants.py [--out ../docs/evidence/mutants-v52.json]
"""
import json, os, re, shutil, subprocess, sys, time, datetime

MUTANTS = [
    ("PqcLib.sol", "return word == 1;", "return true;", "pqcVerify result ignored: any signature accepted"),
    ("PqcLib.sol", "if (pk.length != ML_DSA_87_PK_LEN || sig.length != ML_DSA_87_SIG_LEN) return false;", "", "ML-DSA-87 key and signature size checks removed"),
    ("PqcLib.sol", "if (!success || ret.length != 32) return false;", "if (ret.length != 32) return false;", "a failed pqcVerify staticcall is not treated as invalid"),
    ("PqcLib.sol", "if (!ks.possessionProven) return (KeyCheck.NotProven, pk);", "", "key registered without proof of possession accepted"),
    ("PqcLib.sol", "if (pinned != bytes32(0) && keccak256(ks.pubkey) != pinned) return (KeyCheck.KeyMismatch, pk);", "", "pinned key hash not compared (a rotated or swapped key accepted)"),
    ("PqcLib.sol", "if (ks.algoId != ALGO_ML_DSA_87) return (KeyCheck.UnsupportedAlgo, pk);", "", "non ML-DSA-87 algorithm accepted"),
    ("PqcLib.sol", "if (!ks.registered) return (KeyCheck.NotRegistered, pk);", "", "unregistered key accepted"),
    ("PqcLib.sol", 'return bytes.concat(bytes(MSG_PREFIX), bytes(CHAIN_ID_STR), "|", _hex(digest));', 'return bytes.concat(bytes(MSG_PREFIX), "|", _hex(digest));', "chain id dropped from the signed message (cross-chain replay)"),
    ("PocketDrop.sol", "if (!PqcLib.verify(pk, recipientSig, PqcLib.pqMessage(claimDigest(linkId, recipient, payTo)))) {", "if (false) {", "link claim without the recipient's ML-DSA-87 signature"),
    ("PocketDrop.sol", "_checkBindSig(l.linkKeyHash, bindDigest(linkId, recipient, recipientKeyHash, payTo, feeTo), linkPk, linkSig);", "", "bind without the link key's ML-DSA-87 signature"),
    ("PocketDrop.sol", "if (s != State.Confirmed) revert InvalidState(s);", "", "Confirmed link claimable before the sender confirms the 4 words"),
    ("PocketDrop.sol", "if (msg.sender != l.sender) revert NotSender();\n        if (l.mode != Mode.Confirmed) revert WrongMode();", "if (l.mode != Mode.Confirmed) revert WrongMode();", "anyone can confirm a recipient key"),
    ("PocketDrop.sol", "if (l.recipientKeyHash != expectedRecipientKeyHash) revert RecipientChanged();", "", "confirm ignores which key the sender checked (rebind race)"),
    ("DropPool.sol", "_checkClaimSigs(p.linkKeyHash, poolId, recipient, payTo, linkPk, linkSig, recipientSig);", "", "pool claim without the link and recipient ML-DSA-87 signatures"),
    ("DropPool.sol", "if (claimed[poolId][recipient]) revert AlreadyClaimed();", "", "one account claims a pool twice"),
    ("PocketVault.sol", "if (!PqcLib.verifyForKey(owner, ownerKeyHash, PqcLib.pqMessage(d), sig)) revert BadSignature();", "", "Pocket spend without the owner's ML-DSA-87 signature"),
    ("PocketVault.sol", "        nonce++;\n    }\n\n    /// @dev Access control of both finalize paths.", "    }\n\n    /// @dev Access control of both finalize paths.", "owner intent replayable (nonce not advanced)"),
    ("PocketVault.sol", "if (block.timestamp > deadline) revert Expired();\n        bytes32 d = intentDigest", "bytes32 d = intentDigest", "expired owner intent accepted"),
    ("PocketVault.sol", "if (amount > allowanceLeft()) revert OverDailyLimit();", "", "drops and pools ignore the daily limit"),
    ("PocketRouter.sol", "return target == drop || target == pool || factory.isPocket(target);", "return true;", "router forwards to any contract"),
]

def run_tests():
    sys.stdout.flush()
    p = subprocess.run(["forge", "test", "--fuzz-runs", "64"], capture_output=True, text=True)
    out = p.stdout + p.stderr
    failed = sorted(set(re.findall(r"\[FAIL[^\]]*\]\s+(\w+)\(", out)))
    m = re.search(r"(\d+) tests passed, (\d+) failed", out)
    return p.returncode, failed, (int(m.group(1)), int(m.group(2))) if m else None, out

def main():
    out_path = sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else None
    rc, failed, counts, _ = run_tests()
    if rc != 0: sys.exit("baseline suite is not green; fix it before mutating")
    print(f"baseline: {counts[0]} passed, {counts[1]} failed")
    rows = []
    for f, old, new, why in MUTANTS:
        path = os.path.join("src", f)
        src = open(path).read()
        if src.count(old) != 1:
            sys.exit(f"mutant anchor not found exactly once in {f}: {why}")
        shutil.copy(path, path + ".orig")
        try:
            open(path, "w").write(src.replace(old, new))
            t = time.time()
            rc, failed, counts, out = run_tests()
            compiled = "Compiler run failed" not in out and "Error (" not in out
            killed = rc != 0 and compiled and len(failed) > 0
            rows.append({"file": f"src/{f}", "mutant": why, "killed": killed, "failingTests": len(failed), "examples": failed[:3], "seconds": round(time.time() - t, 1)})
            print(f"{'KILLED ' if killed else 'SURVIVED' if compiled else 'NOCOMPILE'}  {f:16} {why}  ({len(failed)} failing, e.g. {', '.join(failed[:2])})")
        finally:
            shutil.move(path + ".orig", path)
    killed = sum(r["killed"] for r in rows)
    print(f"\n{killed} of {len(rows)} mutants killed by the default Foundry suite")
    if out_path:
        rev = subprocess.run(["git", "rev-parse", "--short", "HEAD"], capture_output=True, text=True).stdout.strip()
        json.dump({"kind": "RECORDED", "what": "Hand-written mutants of the post-quantum and access checks in contracts-v4/src (v5.2 sources). Each must make the default Foundry suite fail.",
                   "command": "cd contracts-v4 && python3 script/mutants.py", "commit": rev, "ranAtUtc": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                   "killed": killed, "total": len(rows), "mutants": rows}, open(out_path, "w"), indent=1)
        open(out_path, "a").write("\n")
    sys.exit(0 if killed == len(rows) else 1)

if __name__ == "__main__":
    main()
