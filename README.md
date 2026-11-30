# Firestore Chat System

This project is a lightweight realtime chat app built with:

- HTML, CSS, and vanilla JavaScript
- Firebase Authentication for guest sessions and optional Google linking
- Firebase Firestore for room and message storage
- Firestore realtime listeners with `onSnapshot`

## Features

- Create or join a chat room with a simple room code
- Realtime message updates for everyone in the same room
- Separate Firestore room documents and `messages` subcollections
- Stealth hidden-chat mode with incoming message count
- Title badge count for hidden incoming messages
- Installable PWA support
- Android packaging path via Trusted Web Activity
- Auth-backed user identity, read receipts, and session restore
- Firestore rules scoped to authenticated users
- Room task commands for creating, listing, and completing shared tasks
- Room changelog commands with shareable project summaries

## Project structure

- `index.html` - app layout
- `styles.css` - UI styling
- `app.js` - Firestore chat logic
- `firebase-config.js` - your Firebase project credentials
- `firestore.rules` - starter Firestore rules
- `ANDROID.md` - smallest-size Android packaging guide

## Firebase setup

1. Create a Firebase project in the Firebase console.
2. Enable Firestore Database.
3. Enable Firebase Authentication.
4. Turn on the Anonymous provider.
5. Turn on the Google provider if you want the `Link Google` button to work.
6. Create a Web App inside your Firebase project.
7. Copy the Firebase config values into `firebase-config.js`.
8. Apply the rules from `firestore.rules`.

## Firestore data model

```text
rooms/{roomId}
  createdAt
  createdBy
  plugins.day.enabled
  plugins.day.schedule.timezone
  plugins.day.schedule.weekdays.{sun|mon|tue|wed|thu|fri|sat}
  plugins.day.userOverrides.{userId}.weekdays.{sun|mon|tue|wed|thu|fri|sat}
  plugins.codex-tasks.enabled
  plugins.alexa.enabled
  settings.queryReminderAudience

rooms/{roomId}/messages/{messageId}
  text
  senderId
  senderName
  createdAt

rooms/{roomId}/codexCommands/{commandId}
  prompt
  status
  requestedBy
  requestedByName
  createdAt
  updatedAt
  startedAt
  completedAt
  result
  error

rooms/{roomId}/queries/{queryId}
  text
  status
  createdAt
  createdBy
  createdByName
  answeredAt
  answeredBy
  answeredByName
  responseText
  taskId
  taskDescription
  reminderIntervalMs
  lastReminderAt
  reminderCount

rooms/{roomId}/teamMembers/{memberId}
  name
  role
  designation
  email
  handle
  status
  notes
  createdAt
  createdBy
  createdByName
  updatedAt
  updatedBy
  updatedByName

rooms/{roomId}/followups/{followupId}
  text
  status
  memberId (null for unassigned followups)
  memberName
  taskId
  taskDescription
  reminderAt
  reminderIntervalMs
  lastReminderAt
  reminderCount
  createdAt
  createdBy
  createdByName
  completedAt
  completedBy
  completedByName

rooms/{roomId}/changelog/{changeId}
  text
  labels
  createdAt
  createdBy
  createdByName

rooms/{roomId}/readReceipts/{userId}
  userId
  displayName
  lastReadMessageId
  lastReadCreatedAt
  updatedAt

rooms/{roomId}/presence/{userId}
  userId
  userName
  status
  idleMs
  lastActiveAt
  lastIdleStartedAt
  helperUpdatedAt
  source

rooms/{roomId}/idleSessions/{sessionId}
  userId
  userName
  startedAt
  endedAt
  durationMs
  decision
  source
  affectedTimer

rooms/{roomId}/tasks/{taskId}
  description
  labels
  status
  createdAt
  createdBy
  createdByName
  completedAt
  completedBy
  completedByName
  totalTrackedMs
  activeTimerStartedAt
  activeTimerStartedBy
  activeTimerStartedByName
  activeTimerDescription
  assigneeMemberId
  assigneeName
  jiraKey
  jiraUrl
  jiraStatus
  jiraUpdatedAt
  source
  codexCommandId
  codexStatus
  codexPrompt
  codexQueuedAt
  codexCompletedAt
  codexResultSummary
  recurrenceId
  recurrenceDateKey
  recurrenceWeekdays
  recurrenceStatus

rooms/{roomId}/taskRecurrences/{sourceTaskId}
  sourceTaskId
  description
  labels
  weekdays
  timezone
  status
  startDateKey
  createdAt
  createdBy
  createdByName
  updatedAt
  updatedBy
  updatedByName

rooms/{roomId}/tasks/{taskId}/timeEntries/{entryId}
  taskId
  taskDescription
  timerDescription
  userId
  userName
  startedAt
  stoppedAt
  durationMs
  createdAt

rooms/{roomId}/tasks/{taskId}/comments/{commentId}
  taskId
  text
  createdAt
  createdBy
  createdByName

rooms/{roomId}/workDays/{userId_dateKey}
  userId
  userName
  dateKey
  startedAt
  plan
  endedAt
  activeTimerStartedAt
  activeTimerStartedBy
  activeTimerStartedByName
  activeTimerDescription
  updatedAt

rooms/{roomId}/workDays/{userId_dateKey}/timeEntries/{entryId}
  description
  timerDescription
  userId
  userName
  startedAt
  stoppedAt
  durationMs
  createdAt

rooms/{roomId}/leaves/{leaveId}
  userId
  userName
  recurrence
  weekdays
  startDateKey
  endDateKey
  reason
  status
  createdAt
  canceledAt

rooms/{roomId}/leaveAnnouncements/{dateKey_leaveId}
  leaveId
  dateKey
  announcedAt
  announcedBy

appSettings/alexa/users/{encodedAlexaUserId}
  roomId
  userName
  updatedAt

appSettings/alexa/commandAudit/{auditId}
  alexaUserId
  roomId
  userName
  command
  ok
  text
  createdAt
```

## Task commands

- `/task create fix that issue #bug #urgent` creates a pending task with optional labels.
- `/task create-start fix that issue #bug` creates a task and starts its timer immediately.
- Task three-dot menus include Repeat settings. Select any weekdays, use the Every day/Weekdays/Weekends shortcuts, or stop an existing recurrence.
- The original task is the first occurrence. Future matching days create separate tasks when the room opens, becomes visible, or remains open across midnight. Missed days are not backfilled.
- `/task list` shows the pending task list only to you. Completed tasks are hidden by default.
- `/task list #bug` shows pending tasks with that label only to you.
- `/task search <query>` searches pending tasks by visible task fields and comments, and shows results only to you.
- `/task search-completed <query>` searches completed tasks separately and shows results only to you.
- `/task current` shows your current active task with quick action buttons.
- `/task view <id>` shows a task only to you. Clicking a task ID in task lists uses this private view.
- `/task share <id>` posts a task view to the group. Private task views also include a Share to group button.
- `/task edit <id> <description> #bug` updates a task description. Labels are replaced only when new labels are included.
- Typing `#` in the composer suggests task IDs and task labels. In `/task edit <id>`, selecting or typing a task ID loads the current task text into the composer for easier editing.
- `/task comment <id> <comment>` adds a comment to a task.
- `/task comments <id>` shows task comments only to you.
- Message bubbles include quick reaction buttons.
- `/task chart pending 30d` shows the daily pending-task backlog trend only to you. Use `created` or `completed` for daily activity instead.
- `/task today #abc123 #def456` adds existing pending tasks to today's plan.
- `/task today list` shows today's planned tasks only to you.
- `/task today review` shows unfinished planned tasks from yesterday with carry, complete, and skip actions.
- `/task important [#label]` asks the Codex worker to recommend important pending tasks without changing task state. Requires `/plugin enable codex-tasks`.
- `/task codex-create <id> [instruction]` queues the task for Codex and stores the linked Codex command/status on the task.
- `/task codex list` shows tasks linked to Codex.
- `/task codex status <id>` shows the linked Codex status and latest result summary for a task.
- `/task codex <id> [instruction]` queues a task directly for the trusted Codex bridge.
- `/task summarize <id>` asks Codex to summarize task comments/context into a suggested `/task edit` command. Requires `/plugin enable codex-tasks`.
- `/task process continue` resumes the last task process for the current room and user.
- `/task start` starts a general timer without linking it to a task.
- `/task start deployment work` starts a general timer with an optional description.
- `/task start <id> deployment work` starts a timer on a task with an optional timer description. Timers remind you in chat and through desktop notifications (when enabled and permitted) after 25 minutes, then every 5 minutes until you continue, complete, or stop it. Only issued reminders count: reopening a suspended or reloaded chat shows a reminder before beginning the unanswered-reminder sequence. If two reminders go unanswered, the timer auto-stops and records time only through the first actual unanswered reminder. The auto-stop message includes the start, recorded end, duration, and auto-stop time, with dates when crossing midnight.
- `/task stop` stops your current active timer, whether it is general or linked to a task.
- `/task stop <id>` stops your running timer and adds the elapsed time to the task.
- `/task continue` keeps the general timer active and resets the next reminder to 25 minutes.
- `/task continue <id>` keeps the running timer active and resets the next reminder to 25 minutes.
- `/task timers` shows all active task and non-task timers. `/timer list` shows the same list.
- `/task summary` shows your work summary for today only to you.
- `/task summary share` posts your work summary for today to the group.
- `/task complete <id>` marks a task complete. The `<id>` can be the short ID shown in the task list, like `#abc123`, or the full Firestore document ID.
- `/task reopen <id>` moves a completed task back to pending.
- `/task label <id> #bug` adds a label to an existing task.
- `/task unlabel <id> #bug` removes a label from an existing task.

## Terminal slash commands

Slash commands can also run from a terminal through the shared Firestore data model.

Save a default room and display name:

```powershell
npm run chat:command -- profile --room testroom --user Lalit
```

Run commands:

```powershell
npm run chat:command -- "/task list"
npm run chat:command -- "/task search deployment"
npm run chat:command -- "/task create Fix terminal command support #feature" --yes
npm run chat:command -- "/task comment #abc123 Leaving a note from terminal" --yes
npm run chat:command -- "/query Is this ready to deploy?" --yes
npm run chat:command -- "/codex review the latest diff" --yes
```

Useful options:

```powershell
npm run chat:command -- "/task list" --room testroom --user Lalit
npm run chat:command -- "/task create Check safety #ops" --dry-run
npm run chat:command -- "/task list" --json
```

Read-only commands run immediately. Write and risky commands ask for confirmation unless `--yes` is passed. The CLI currently supports `/task help|create|show|list|search|completed|chart|timers|complete|reopen|comment|codex-create|codex list|codex status`, `/timer help|list`, `/day help|idle`, `/change help|add|list|summary`, `/changelog <handle>`, `/query help|create|list|respond|close`, `/codex`, `/plugin list|enable|disable`, `/lead list`, and `/team list|task list|followup list`. Browser-local commands such as `/remind`, `/debug`, and detailed day timer workflows still need the browser.

## Query commands

- `/query Can you confirm deployment?` creates a pending query and posts it to the room.
- `/query after 1h Can you confirm deployment?` creates a query with a custom reminder interval. Durations support `m`, `h`, and `d`, such as `10m`, `1h`, `1d`, or `5d`.
- `/query task <task-id> What is blocked?` creates a pending query linked to a task and adds the question as a task comment.
- `/query task <task-id> after 1d What is blocked?` creates a task-linked query with a custom reminder interval.
- `/query list` shows all pending room queries only to you.
- `/query respond <id> Looks good` marks the query answered, posts the response to the room, and adds the response as a task comment for task-linked queries.
- `/query close <id>` marks one of your queries answered without response text.
- Pending queries remind users locally every 10 minutes by default while the app is open. A custom query duration changes both the first reminder delay and repeat interval for that query.
- Advanced Settings can change the query reminder audience to `All`, `Asker`, or `Others`, either for the group or only for you. If browser notifications are enabled, query reminders also use notifications.

## Self reminder commands

- `/remind 15m Follow up with Rahul` creates a local-only reminder for yourself. Durations support `m`, `h`, and `d`, such as `15m`, `1h`, or `1d`.
- `/remind after 1h Check deployment` also creates a self reminder.
- `/remind list` shows your saved self reminders only to you.
- `/remind cancel <id>` cancels a self reminder.
- Self reminders are stored in this browser and do not add Firestore reads.

## Changelog commands

- `/change add Added lead filters #feature` logs a project change with optional labels.
- `/change list` shows recent changes only to you.
- `/change summary` generates a copyable project change summary only to you.
- `/change summary share` posts the project change summary to the group.

## Repo changelog

Project code changes are tracked in `CHANGELOG.md`.

```powershell
npm run changelog:add -- --summary "Built changelog summary handler"
npm run changelog:add -- --show "#deploy-20260817-1030"
npm run chat:command -- "/changelog #deploy-20260817-1030"
npm run chat:command -- "/change summary #deploy-20260817-1030"
```

When `npm run codex:bridge` runs with a write-enabled sandbox, it appends a changelog entry automatically after successful Codex commands that changed project files.

Repo changelog entries use stable handles such as `#deploy-YYYYMMDD-HHMM` so a release can be referenced later from the terminal. Browser `/change` commands remain room changelog commands stored in Firestore; repo handle lookup is terminal-local because the browser cannot read repo files.

## Safe release workflow

Use `release:chat` to collect completed Codex worktree fixes into the main chat checkout, verify them, write a handled changelog entry, and only then commit, push, and deploy.

Dry-run checks only:

```powershell
npm run release:chat -- --source-worktree C:\Users\lalit.jhandai\.codex\worktrees\abcd\chat --target C:\work\poc\chat
```

Apply reviewed fixes and write a changelog handle, without commit/push/deploy:

```powershell
npm run release:chat -- --source-worktree C:\Users\lalit.jhandai\.codex\worktrees\abcd\chat --target C:\work\poc\chat --apply --summary "Fix chat timers"
```

After reviewing the target diff and changelog entry, run the real release:

```powershell
npm run release:chat -- --target C:\work\poc\chat --commit --push --deploy --yes --handle "#deploy-20260817-1030" --summary "Fix chat timers"
```

Safety gates:

- The target checkout must be on `master` by default; use `--branch <name>` only when releasing another branch intentionally, or `--branch any` for dry-run/testing a detached Codex worktree.
- The target checkout must be clean before applying a source patch unless `--allow-dirty-target` is passed after manual review.
- `--push` and `--deploy` require `--commit`.
- `--commit`, `--push`, and `--deploy` require `--yes`.
- Checks run before any commit, push, or Firebase deploy: patch applicability, JS syntax checks, `firebase.json` presence, and Firebase CLI command discovery. Missing Firebase CLI is reported during dry-runs and blocks `--deploy`.

## Plugin commands

- `/plugin enable leads` enables lead capture for the current group.
- `/plugin disable leads` disables lead capture for the current group.
- `/plugin enable team` enables team management for the current group.
- `/plugin disable team` disables team management for the current group.
- `/plugin enable day` enables attendance, day schedules, breaks, and leave for the current group.
- `/plugin disable day` disables day commands and removes the `/day start` requirement before timers.
- `/plugin enable timer` enables standalone meeting/regular timers for the current group.
- `/plugin disable timer` disables standalone timer commands.
- `/plugin enable codex-tasks` enables task-to-Codex commands for the current group.
- `/plugin disable codex-tasks` disables task-to-Codex commands for the current group.
- `/plugin enable alexa` enables Alexa voice commands for the current group.
- `/plugin disable alexa` disables Alexa voice commands for the current group.
- `/plugin list` shows enabled and disabled group plugins only to you.

## Alexa plugin

Alexa voice commands are available after `/plugin enable alexa`.

The Firebase-hosted web app stays on Firebase Hosting. Alexa runs from a separate AWS Lambda custom skill backend in `alexa-skill/`.

Setup:

```powershell
cd C:\work\poc\chat\alexa-skill
npm install
npm run check
```

Configure the Lambda with:

```text
ALEXA_SKILL_ID=amzn1.ask.skill...
FIREBASE_PROJECT_ID=chat-6835e
FIREBASE_SERVICE_ACCOUNT_JSON={"type":"service_account",...}
```

Use `alexa-skill/interaction-model.json` in the Alexa Developer Console. After deployment, say `setup room myteam as Lalit`, then try `list tasks`, `create task follow up with Rahul`, or `run command task list`.

Alexa speaks results during the invoked skill session. Household Alexa Announcements and out-of-session notifications are not part of v1.

## Lead commands

Lead commands are available after `/plugin enable leads`.

- `/lead Rahul phone:9999999999 email:rahul@example.com company:Acme source:referral notes:interested in demo` creates a lead and posts a compact lead card to the group.
- `/lead x property is available at Jaipur for 50k per gaj, posted by Ritu` creates a property lead from sentence-style text.
- `/lead property:x location:Jaipur pricePerGaj:50k per gaj postedBy:Ritu notes:corner plot` creates a property lead from structured fields.
- `/lead new` fills the composer with a lead template.
- `/lead list` shows recent leads only to you.
- `/lead view <id>` posts a lead card to the group. Lead IDs are shown like `~abc123`.
- `/lead update <id> status:contacted owner:Lalit pricePerGaj:55k per gaj notes:demo scheduled` updates a lead and posts the updated card to the group.

## Team commands

Team commands are available after `/plugin enable team`.

- `/team member add name:Rahul role:Developer designation:SDE email:rahul@example.com handle:@rahul notes:Backend owner` adds a team member and posts a member card to the group.
- `/team list` shows team members only to you. Old `/team member list` and `/team members list` commands still work.
- Team member references are readable mentions like `@rahul`, generated from `handle` first and then `name`. If two members produce the same mention, the app shows `@rahul-abc123` with the member short ID suffix. Old `%abc123` references still resolve.
- `/team member view @rahul` posts a team member card to the group.
- `/team member update @rahul role:Lead designation:Senior status:active notes:Owns API work` updates a member and posts the updated card to the group.
- `/team task assign <task-id> @rahul` assigns an existing room task to a team member.
- `/team task list` shows tasks with a team assignee or Jira reference only to you.
- `/team task list @rahul` shows team tasks for one member only to you.
- `/team task jira <task-id> CMPL-123 https://jira.example.com/browse/CMPL-123` stores Jira metadata on an existing room task. Jira live fetching is not included in this browser-only version.
- `/team followup add unassigned after 1d Confirm estimate` creates an unassigned followup with reminders.
- `/team followup add @rahul after 1d Confirm estimate` creates a member followup with reminders.
- `/team followup task <task-id> after 2h Check blocker` creates a task-linked followup with reminders.
- `/team followup list` shows pending team followups only to you. Followup IDs are shown like `!abc123`.
- `/team followup continue <id>` keeps a followup pending and resets its next reminder.
- `/team followup done <id>` marks a followup complete and stops reminders.

Jira integration is prepared through task fields (`jiraKey`, `jiraUrl`, `jiraStatus`, `jiraUpdatedAt`, `source`). A future Firebase Cloud Function or small backend service should fetch Jira issues server-side and write them into Firestore so Jira API tokens are never exposed in the browser.

## Codex commands

The browser and terminal use the shared Firestore queue by default. Submit from a phone or another PC; the worker runs on the Mac and posts results even if the submitting browser closes.

- `/plugin enable codex-tasks` enables task commands for the current room.
- `/task codex-create <id> [instruction]` atomically queues a command and links it to an existing task.
- `/task codex list` and `/task codex status <id>` show linked task state.
- `/task codex <id> [instruction]` in the browser queues task context without replacing its persistent link.
- `/codex <instruction>` queues a standalone command.
- `/codex results` in the browser shows the latest result for the current room and selected transport.
- `/task show <id>` in the terminal reads task details and all comments; add `--json` for structured output.

Task prompts include the room, full task ID, description, labels, comments, and instruction. Successful execution changes **Codex status**, not the task's pending/complete status. Clarification questions are returned as result text.

### Mac setup

Check `codex --version` and `codex login status` first; run `codex login` if needed. The worker detects `codex` on PATH or the standalone macOS app binary. Use `--codex-bin <path>` to override.

Start with the separate integration room and read-only sandbox:

```sh
npm run chat:command -- profile --room codex-integration-test --user Lalit
npm run tasks:pending -- --json
npm run chat:command -- "/task show <id>" --json
npm run codex:bridge -- --room codex-integration-test --sandbox read-only --cwd /Users/lalitj/work/iw/chat
```

For actual fixes, explicitly select `--sandbox workspace-write`. The room and working directory are fixed by the worker; queued prompts cannot choose them. Start workers only for rooms whose submitters you trust. Existing room rules permit authenticated clients; room passcodes are not server-side queue authorization.

The worker starts manually, and this Mac must remain awake. Stop with Ctrl+C. Polling defaults to 60 seconds; use `--poll-ms 5000` for testing or `--once` to recover saved results and process at most one queued command.

Commands are claimed atomically and processed oldest-first, one at a time per worker. A process lock prevents two workers using the same queue directory. Results are saved in `<cwd>/.codex-queue/outbox` before uploading. Network failures retry, expired Firebase tokens refresh, and restarting the worker retries saved result delivery. Interrupted executions become failed; inspect any edits before explicitly resubmitting. Do not delete the outbox before recovery.

Task status, result comment, and room result message are committed atomically. Comments use the worker's authenticated identity. Older results never replace a task's newer Codex link, and replaying delivery does not duplicate comments. Existing queued commands remain compatible.

### Optional localhost transport

Explicitly choose `/codex transport local` in the browser to use the local HTTP bridge. Switch back with `/codex transport firebase`. No automatic fallback or duplicate submission occurs. The terminal always uses Firestore.

```sh
npm run codex:local -- --sandbox read-only --cwd /Users/lalitj/work/iw/chat
```

Local mode is for a browser on the same machine. It uses `http://127.0.0.1:17345`; override with `--local-port` and browser `localStorage.setItem("codex-local-bridge-url", "http://127.0.0.1:17346")`. It serializes commands and restores status from `commands.jsonl` and `results.jsonl` after restart. Local-mode task updates require the submitting browser to reconnect; shared mode does not.

Run integration regression tests with `npm run test:codex`. Run the macOS localhost/restart test with `npm run test:codex:local` (requires a loopback listener).

## Codex pending task export

Codex can fetch pending room tasks from Firestore as Markdown:

```powershell
npm run tasks:pending -- --room testroom
```

Useful filters:

```powershell
npm run tasks:pending -- --room testroom --label bug
npm run tasks:pending -- --room testroom --created-by-name Lalit --limit 10
npm run tasks:pending -- --room testroom --json
```

Room selection is `--room`, then `ROOM_ID`, then the saved terminal profile. The script signs in anonymously with the Firebase web app config and reads pending tasks using the same Firestore rules as the chat app.

## Timer commands

- `/timer start daily standup` starts a standalone non-task timer for meetings or regular work.
- `/timer stop` stops the standalone timer and saves it to today's time entries with `timerSource: "timer"`.
- `/timer continue` keeps the standalone timer active and resets the next reminder.
- `/timer log 09:30 10:15 Daily standup` manually logs past standalone timer time for the current day only. Previous-day, future-day, future-time, and end-before-start entries are rejected. Manual entries are saved with `manual: true`, `manualLoggedById`, `manualLoggedByName`, and `manualLoggedAt` audit metadata.
- `/timer list` shows the same active task and non-task timer list as `/task timers`.
- `/timer history today` shows stopped standalone timer entries for today and marks manual entries with `[manual]`.

## Windows idle helper

The browser can only see activity while the app is open. For OS-wide Windows idle tracking, run the local desktop helper:

```powershell
npm run idle:helper
```

Useful helper commands:

```powershell
npm run idle:status
npm run idle:install-startup
npm run idle:uninstall-startup
npm run chat:command -- "/day idle today"
```

The helper listens on `http://127.0.0.1:17347`, samples Win32 `GetLastInputInfo` about every 5 seconds, and starts an idle session after 1 minute by default, including that first minute. Activity spanning at most 2 minutes between breaks stays in the same session and counts toward its duration. More than 2 minutes of activity ends the session at the first observed return, so the Keep/Discard prompt is delayed until the return is confirmed. Configure these limits with `--idle-threshold-ms` and `--merge-gap-ms`. Polling gives approximate boundaries (normally within one polling interval), not exact input-event timestamps. The browser sends the current room/user context to the helper while you are signed in. The helper writes your `presence/{userId}` document and `idleSessions` records, but it does not mutate timers. Failed session writes retry while the helper remains running; pending writes are held in memory.

Idle reports show seconds and limit each session to the selected calendar day. Existing records are not rewritten, and previously unrecorded short breaks cannot be recovered. Restart an already-running helper to load code changes. Existing startup entries contain explicit polling/threshold settings; run `npm run idle:install-startup` again to adopt the new defaults for future logins.

When you return from idle, the browser shows a local prompt to keep or discard the idle session. In v1 this records `decision: "kept"` or `decision: "discarded"` only; timer elapsed time is not automatically adjusted. `/day status`, `/day summary`, `/day timesheet`, and `/day idle` include recorded system idle totals.

## Day commands

Day commands are available after `/plugin enable day`. The Day plugin is disabled by default.

- `/day start` starts your day and posts attendance to the group.
- There is no manual `/day idle` status today. After `/day start`, the app treats you as idle when no timer is running, reminds you locally every 5 minutes, and counts those reminders in `/day status` and the day summary. The optional Windows idle helper records OS-wide idle sessions separately.
- `/day plan Ship feature X` saves and posts your plan to the group.
- `/day free tired` marks your current availability as free with an optional reason and posts it to the group.
- `/day status` shows your current day status only to you.
- `/day schedule` shows your effective schedule using your override when present, otherwise the group schedule.
- `/day schedule set mon-fri 09:30 18:30` sets the group default schedule.
- `/day schedule off sat sun` marks group weekdays off.
- `/day schedule user set mon-fri 10:00 19:00` sets your personal schedule override.
- `/day schedule user clear` clears your personal schedule override.
- `/day coach` asks the Codex worker for a short AI day-coach recommendation.
- `/day timesheet` shows your timesheet for today only to you.
- `/day timesheet 2026-07-01 @lalit` shows a timesheet for a specific day and display-name handle.
- `/day idle` shows your idle history for today only to you.
- `/day idle 2026-07-01 @lalit` shows idle history for a specific day and display-name handle.
- `/day idle pending` lists idle sessions still waiting for Keep or Discard.
- `/day idle pending 2026-07-01 @lalit` lists pending idle actions for a specific day and display-name handle.
- `/day break start` changes the app color while your break is active. Activity during a break shows a local prompt to stop it.
- `/day end` ends your day and posts your work summary to the group.
- `/day leave tomorrow Sick leave` schedules leave and posts it to the group.
- `/day leave 2026-05-20 to 2026-05-22 PTO` schedules a multi-day leave.
- `/day leave weekly sat sun Weekly off` schedules recurring weekly leave until canceled.
- `/day leave list` shows your upcoming leaves only to you.
- `/day leave cancel <id>` cancels one of your leaves and posts the cancellation to the group.

Schedule weekdays support `sun`, `mon`, `tue`, `wed`, `thu`, `fri`, `sat`, ranges like `mon-fri`, plus `weekdays`, `weekends`, and `all`. Schedule times use `HH:mm` in `Asia/Kolkata` by default. Start time posts a local prompt only. End time auto-ends the day only when no timer or break is active; otherwise it posts a local prompt.

Leave dates support `today`, `tomorrow`, and `YYYY-MM-DD`. Day-of leave announcements are created when a room participant opens the room on that leave date. Weekly leaves announce on matching weekdays using the same daily announcement lock.

## Hidden chat behavior

- A local stealth mode can hide all chat messages from view.
- While it is active, sent messages are still stored in Firestore but are not shown on screen.
- Incoming messages are hidden and shown only as a count.
- The chat can be briefly revealed for 10 seconds, then it hides again automatically.

## Run locally

Because the app uses ES modules, serve it from a local web server instead of opening the HTML file directly.

PowerShell:

```powershell
cd C:\work\poc\chat
python -m http.server 5500
```

Then open:

```text
http://localhost:5500
```

## Run without a local server

The easiest way to use this app without running `python -m http.server 5500` is to deploy it to Firebase Hosting.

Files already added for this:

- `firebase.json`
- `.firebaserc.example`

One-time setup:

1. Install the Firebase CLI.
2. Copy `.firebaserc.example` to `.firebaserc`.
3. Replace `your-firebase-project-id` with your real Firebase project ID.
4. From `C:\work\poc\chat`, run:

```powershell
firebase login
firebase deploy
```

After deployment, open the Firebase Hosting URL, and install the app from the browser if you want it as a desktop app. At that point, you no longer need the Python server.

## Android app

For the smallest Android package, use a Trusted Web Activity instead of a WebView wrapper. The app is already structured as a PWA, so the Android build can stay as a thin shell around the Firebase-hosted app.

See `ANDROID.md` for the Bubblewrap build flow and Digital Asset Links setup.

## Important note

The included `firestore.rules` file now requires Firebase Auth. It verifies message authors and read-receipt owners, but room membership is still simple for this demo. For a production app, add explicit room membership checks and avoid storing passcodes in client-readable room documents.
