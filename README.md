# Iridion releases

Public release channel for Iridion, a Windows tray app that tracks
the daily prices of PC components at Bulgarian resellers.

## What's here

| Path | What it is |
|------|------------|
| [Releases](../../releases) | Iridion installers and `latest.yml`. Installed copies check them once a day and offer **Restart and install**. |
| `definitions/bg.json` | How Iridion reads each Bulgarian reseller's search and product pages (declarative data, never code) |
| `definitions/bg.json.sig` | Base64 Ed25519 signature of the exact bytes of `bg.json` |
| `definitions-public-key.pem` | The public key Iridion ships with; it accepts only files signed by the matching private key |

Iridion downloads `definitions/bg.json` and its signature once a day. It applies a file only if
the signature is valid, the file is valid, and its `version` is newer than the one it has. Anything
else is discarded and the current definitions are kept.

## Publishing new definitions (maintainer)

1. In the Iridion repository, update `resources/definitions/bg.json`, raise `version`, save fixture
   pages for the changed shops, and run `npm run definitions:verify -- resources/definitions/bg.json --unsigned`.
2. Copy the file to `definitions/bg.json` here and push to `master`.
3. The **Sign definitions** workflow checks the file, signs it with the `DEFINITIONS_SIGNING_KEY`
   secret, and commits `bg.json.sig`. Installed copies pick it up within a day.

To check the secret at any time, run **Actions → Check signing key → Run workflow**. It confirms the
key is set, is an Ed25519 key, and matches `definitions-public-key.pem` (the key Iridion trusts), and
that the published signatures are valid. It changes nothing and never prints the key.

Never commit the private key. It lives in the maintainer's password manager and in the
`DEFINITIONS_SIGNING_KEY` Actions secret of this repository.
