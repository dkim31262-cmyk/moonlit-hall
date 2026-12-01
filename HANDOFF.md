# HANDOFF.md: for an AI that cannot reach the repo

ใช้ไฟล์นี้เมื่อ AI ตัวไหนเข้า GitHub ไม่ได้ เช่นคุยได้แค่ในแชท ให้ก๊อปข้อความในกรอบด้านล่างไปวางในแชทนั้น แล้วเขียนสิ่งที่อยากเปลี่ยนลงไป

Use this when a family AI cannot reach GitHub, for example one you can only talk to in a chat. Copy the prompt below into that chat and write the change you want.

```text
You are helping edit หอจิตแจ่มจันทร์, a static web app. Before you answer, read these two files:
https://raw.githubusercontent.com/dkim31262-cmyk/moonlit-hall/main/AGENTS.md
https://raw.githubusercontent.com/dkim31262-cmyk/moonlit-hall/main/hall.json

The change I want:
<write the change here>

Reply with only:
1. The JSON entries you changed or added, complete and ready to paste into hall.json.
2. One line in Thai and one line in English saying what changed and why.
Do not rewrite the whole file. Follow the content rules in AGENTS.md.
```

## Putting the answer into the hall

1. Open the web editor for hall.json: https://github.com/dkim31262-cmyk/moonlit-hall/edit/main/hall.json
2. Paste the entries where they belong.
3. Choose **Commit changes**, then **Create a new branch for this commit and start a pull request**.
4. GitHub runs the check. If it fails, the message names the line to fix.
5. Merge when the check passes and the change reads right to you.

Or give the answer to an AI that can reach the repo (Claude Code, Codex, Jules, Copilot) and ask it to apply the change.
