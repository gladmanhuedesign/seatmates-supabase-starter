# Chat and trades

## What you will get

### Chat
- A **Chat** tab for each group's members, plus a chat thread on every offer for the holder, admins, people it has reached, and its buyer.
- A separate private buyer–seller conversation after an award; ticket senders and other members cannot read it.
- Automatic offer updates for posting, awards, payment sent/confirmed/problem, transfer, acceptance, and lapsed payment. Updates link back to the handoff controls.
- Message reporting with reasons and an admin review queue; account blocking; per-thread mute; unread timestamps; short polling for new messages.
- Blocking stops direct messages and hides that person's messages everywhere for the blocker. Blocking never changes group membership or ticket ownership.

### Trades
- A **Trades** tab with an open, group-only trade board and a private list of your proposals.
- Propose any number of your games for any number of another member's games, with optional cash in either direction or no cash. Individual seats already split between holders move only for the seats the proposing holder actually owns.
- The recipient can accept, decline, or counter. The proposer can cancel. A counter replaces the old proposal with a new one in the opposite direction.
- Acceptance re-checks ownership and active offers, then moves the recorded seats and updates the calendar atomically. Accepted trades post to group chat; conflicting open board posts close.
- Open board posts such as “I'd swap this for any Saturday,” with a button to propose a trade in response.
- Cash remains an agreement between the two people; Rowbird does not move or mark money as paid.

## Safety rules
- Group chat is for owners/admins/members, not friends. Friends can use offer threads they can already access.
- Pending trade terms are visible only to the two parties and group admins. Only the recipient can accept/decline/counter.
- Games with seats in an open or awarded offer cannot be proposed or accepted in a trade.
- All reads and writes go through authenticated server functions with explicit membership and participant checks. New database tables remain deny-all to browser clients.

## Technical work
1. Add private tables for conversations, messages, per-person chat settings, reports, blocks, trades, trade items, and board posts; add an atomic trade-acceptance function.
2. Add chat/trade server functions and shared message/composer components; hook offer and handoff events into system messages.
3. Add Chat, Trades, and trade-detail routes, offer/direct chat panels, navigation, queries, and pending-trade tasks on Home.
4. Add focused tests for chat access rules, trade terms, counters, and acceptance conflicts; run the existing suite and verify the main screens in the browser where a session is available.
