# Wildsen Wallpaper Sync

Optional local bridge for **WILDSEN | Daily HUD** in Wallpaper Engine. It reads and updates checkboxes in today's Obsidian daily note on the same Windows PC. The wallpaper's local checklist also works without this plugin.

![Wallpaper Sync illustrated interface preview (demo data)](images/preview.svg)

## Requirements

- Obsidian Desktop (Windows), version 1.5 or newer.
- An existing vault with the Daily Notes core plugin enabled and a daily note opened or created for today's date.
- WILDSEN | Daily HUD installed in Wallpaper Engine. The web wallpaper and this Obsidian plugin are separate. No Android app is included.

## Quick setup

![Illustrated pairing guide](images/quick-start.svg)

**1. Install the plugin.** Download [main.js](https://github.com/Wildsens/wildsen-wallpaper-sync/releases/latest/download/main.js) and [manifest.json](https://github.com/Wildsens/wildsen-wallpaper-sync/releases/latest/download/manifest.json). Put both files in `.obsidian/plugins/wildsen-wallpaper-sync/` inside your vault. In Obsidian, enable Wildsen Wallpaper Sync in Settings > Community plugins.

**2. Open today's note.** Enable the built-in Daily Notes plugin and open or create today's daily note.

**3. Pair once.** Open the Obsidian command palette (Ctrl+P) and run **Pair wallpaper with local code**. In [Daily HUD](https://steamcommunity.com/sharedfiles/filedetails/?id=3861554113), open LOCAL SYNC / SETTINGS and choose **Pair local Obsidian**. Select **Send to Obsidian**. If your older wallpaper shows a Copy button, ignore it. Match the last eight characters in both windows, click **Pair wallpaper** in Obsidian, then **Connect** in Daily HUD.

Keep Obsidian open while the wallpaper syncs. To add a task with the keyboard, run **Open synchronized task editor** in Obsidian.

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
