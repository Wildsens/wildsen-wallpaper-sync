# Wildsen Wallpaper Sync

Optional local bridge for **WILDSEN | Daily HUD** in Wallpaper Engine. It reads and updates checkboxes in today's Obsidian daily note on the same Windows PC. The wallpaper's local checklist also works without this plugin.

## Requirements

- Obsidian Desktop (Windows), version 1.5 or newer.
- An existing vault with the Daily Notes core plugin enabled and a daily note opened or created for today's date.
- WILDSEN | Daily HUD installed in Wallpaper Engine. The web wallpaper and this Obsidian plugin are separate. No Android app is included.

## Manual installation

1. Download `manifest.json` and `main.js` from this repository (use the Raw download for each file).
2. Open your vault folder in your file manager. Create `.obsidian/plugins/wildsen-wallpaper-sync/` if it doesn't exist.
3. Put the two files directly inside that folder. Do not put them inside an extra nested repository folder.
4. In Obsidian, open Settings → Community plugins. Enable **Wildsen Wallpaper Sync**. Review the source before enabling a manually installed plugin.
5. Open or create today's daily note through the Daily Notes command.

## Pair Wallpaper Engine and Obsidian

1. In Obsidian open the command palette and run **Pair wallpaper with local code**. Leave the pairing dialog open.
2. In Daily HUD expand LOCAL SYNC / SETTINGS, click **Pair local Obsidian**, then **Copy code**. A random 64-character pairing code is generated.
3. If copying is supported, paste the code in Obsidian. Wallpaper Engine may block clipboard access: in that case choose **Send to Obsidian** and the local bridge fills the code in the already-open dialog. Compare the last eight characters shown in both places and click **Pair wallpaper** only if they match. Do not post or share the code.
4. Return to Daily HUD and click **Connect**.
5. The wallpaper displays today's tasks. Changes use a revision check and are rejected if the note changed; refresh, then retry.

The Obsidian command **Open synchronized task editor** allows typing a new task using your physical keyboard.

## Security and privacy

- The bridge listens only on `127.0.0.1:17841`; it does not expose a LAN or internet server.
- A 256-bit random bearer credential is generated at setup. Credentials live in local app/browser storage and are not in the vault, public files, or Workshop item.
- Task requests require the bearer credential, expected local Host and opaque/null origin policy. The separate pairing-request endpoint accepts only a candidate code while you explicitly have the pairing modal open for up to two minutes. It cannot read tasks, rotate credentials, or pair automatically; compare the displayed eight-character suffix and manually confirm the code. The endpoint only reads or writes today's Markdown checkboxes; it does not expose arbitrary files or paths.
- Task rendering uses text nodes. Requests have size limits and write operations require a matching revision.
- Do not share the pairing code. Anybody who controls your machine or obtains the code could read and change today's tasks locally.
- Re-pairing changes the bridge credential, invalidating the previous code; other wallpapers need re-pairing. Disconnect removes the wallpaper's copy of the code; disable the plugin to stop the bridge.
- This is not a formal security audit or a guarantee against compromise. Keep Obsidian and Wallpaper Engine up to date.

## Limitations / troubleshooting

- Obsidian must be open on the same PC while using live sync. This bridge does not synchronize across devices or run on Android.
- If port 17841 is occupied, disable conflicting services before trying again; do not expose it through port forwarding.
- If no daily note exists, create it first. Daily note naming/folder is read from your own Obsidian Daily Notes configuration; uniquely matched standard dates can also be resolved.
- YAML front matter and fenced code blocks are ignored. Tasks are parsed as Markdown checkbox lines. Unusual Markdown structures may need adjustment.
- Local source syntax, mock pairing and configuration checks were performed. Real-world cross-device sync is not independently verified.

## Removal

In Daily HUD select **Disconnect**, disable Wildsen Wallpaper Sync in Obsidian, then remove its two files from the plugin folder if desired. Your daily note files remain untouched.
