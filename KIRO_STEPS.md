# Séance in Kiro — step by step (50 credits)

## 1. Repo (5 min)
```bash
cd ~/Desktop/seance
unzip ~/Downloads/seance-kiro-start.zip
ls -a            # .kiro, README.md, KIRO_SPEC_PROMPT.md, ...
# put your name in LICENSE
git init && git add . && git commit -m "Kiro steering, MCP config and spec prompt for Seance"
git branch -M main
git remote add origin https://github.com/indhuja-elumalai/seance.git
git push -u origin main
```

## 2. Open in Kiro (5 min)
1. File -> Open Folder -> `~/Desktop/seance`.
2. If you see "Restricted Mode": click **Manage -> Trust**.
3. Kiro panel (ghost icon): Steering shows 5 docs (product, persona, tech, design, interfaces).
   MCP Servers shows `fetch` (needs `uv`: `pip install uv`). 📸

## 3. MCP proof first (1 message)
In Kiro chat (Vibe is fine), send:
`Use the fetch tool to call https://archive.org/wayback/available?url=orkut.com and
https://web.archive.org/cdx/search/cdx?url=orkut.com&output=json&fl=timestamp&filter=statuscode:200&collapse=timestamp:6&limit=20
and summarise the response shapes for lib/wayback.` 📸

## 4. Spec (1 message + approvals)
Click **Spec**, paste the text below the dashed line in `KIRO_SPEC_PROMPT.md`.
Approve requirements -> design -> tasks. 📸 each. Avoid change requests (credits).
```bash
git add . && git commit -m "Kiro spec: seance-mvp" && git push
```

## 5. Run only the [KIRO] tasks (2, 3, 4)
Click **Start task** on each. After each:
```bash
git add . && git commit -m "Kiro: <module>" && git push
```
(Tests run after my app zip adds package.json.)

## 6. Hooks (after my zip is in)
Agent Hooks -> + :
1. `When a file in lib/ is saved, run npm test and fix failing tests.`
2. `When tasks.md changes, update the "How I used Kiro" section in README.md.`

## 7. Tell Claude your credit count after step 4.
