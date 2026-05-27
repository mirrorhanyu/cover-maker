# Cover Maker Skill Integration Guide

A skill definition enabling AI Agents (e.g. Claude) to seamlessly invoke the interactive cover designer on behalf of a human user.

## Command Signature

```bash
# Style 1: Positional arguments
cover-maker <input_dir> <output_dir> [options]

# Style 2: Option flags
cover-maker -i <input_dir> -o <output_dir> [options]
```

### Options

- `-i, --input <dir>`: Directory containing input photos/images.
- `-o, --output <dir>`: Directory where the output files will be written.
- `--json`: Enables structured NDJSON output to stdout (one JSON object per line).
- `--port <n>`: Specifies a custom port. If unavailable, fails fast with exit code 1.
- `--no-open`: Disables automatic browser opening (highly recommended for SSH/Remote environments).
- `--timeout <minutes>`: Sets inactivity shutdown timer. Default is 30 minutes.
- `--preset <name>`: Pre-loads specific canvas layout algorithms on start.

---

## Agent Invocation Workflow

> [!IMPORTANT]
> **This command is interactive and blocking.** It waits for the human user to edit, design, and click "Export and Complete" in their local browser. Expect a duration of 1 to 10 minutes.

### 1. Startup phase
Run the command using a streaming shell execution:
```bash
cover-maker ./photos ./out --json
```

### 2. Event loop parsing (NDJSON)
Read stdout line-by-line. Every line is a structured JSON event:

#### Ready Event (`ready`)
Once the server starts, it prints a `ready` event. **Immediately report the URL to the user** so they can open it:
```json
{"event":"ready","url":"http://localhost:5173","port":5173,"input_dir":"./photos","output_dir":"./out","image_count":12}
```
**Action:** Share the `url` link with the human user in chat. Encourage them to perform their design edits there.

#### Heartbeat Event (`heartbeat`)
Every 30 seconds, a heartbeat keeps the stream active. Ignore this event:
```json
{"event":"heartbeat","ts":1735000000}
```

#### User Editing Event (`editing_started`)
Indicates the user has added layers or begun design configurations:
```json
{"event":"editing_started","ts":1735000010}
```

#### Complete Event (`completed`)
Triggered when the user clicks "Export & Complete". The server saves the files and exits gracefully:
```json
{"event":"completed","outputs":["./out/cover.png","./out/cover.meta.json"],"duration_seconds":143}
```
**Action:** Process the compiled PNG file and its metadata. Present the design result to the user!

---

## Exit Code Meanings

| Exit Code | Classification | Trigger Scenario |
|-----------|----------------|------------------|
| **0**     | Success        | User completed design, exported images cleanly |
| **1**     | General Error  | Unexpected internal server or port assignment error |
| **2**     | CLI Arguments  | Bad parser parameters |
| **3**     | Input Error    | Input directory missing or holds no supported images |
| **4**     | Output Error   | Output directory not writable or cannot be created |
| **124**   | Timeout        | Inactivity timer expired (default 30m) |
| **125**   | Abandoned      | Browser tab closed or failed to start |
| **130**   | Cancelled      | SIGINT (Ctrl+C) manual exit |
