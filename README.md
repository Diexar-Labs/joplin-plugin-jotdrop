<div align="center">

<img src="https://raw.githubusercontent.com/Diexar-Labs/joplin-plugin-jotdrop/main/images/hero.png" alt="JotDrop for Joplin, a Google Keep style card view plugin that shows your Joplin notes as colorful cards on desktop and Android" width="820" />

# JotDrop for Joplin

### Your Joplin notes. Now as cards.

The free, open-source **Google Keep style card view for Joplin**, on **Joplin desktop** and **Joplin for Android**.<br/>
Every note you already have becomes a card you can pin, color, drag and tick off.<br/>
Nothing to convert. No account needed. Your notes stay in Joplin.<br/>
Want to capture on the go? Notes from the **JotDrop app** can land on your board through **JotDrop Cloud**.

[**Get it**](#get-jotdrop-for-joplin) · [**Features**](#features) · [**On your phone**](#on-your-phone) · [**From the JotDrop app**](#from-the-jotdrop-app-into-joplin) · [**Share by link**](#share-a-note-by-link) · [**How it works**](#how-it-works) · [**JotDrop app and Cloud**](#the-rest-of-jotdrop-android-app-and-jotdrop-cloud) · [**FAQ**](#faq) · [**jotdrop.net**](https://jotdrop.net/)

[![License: MIT](https://img.shields.io/badge/License-MIT-f4c458.svg)](LICENSE) [![Joplin plugin](https://img.shields.io/badge/Joplin-plugin-14213d)](#get-jotdrop-for-joplin) [![npm](https://img.shields.io/npm/v/joplin-plugin-jotdrop?color=14213d&label=npm)](https://www.npmjs.com/package/joplin-plugin-jotdrop) [![Platforms](https://img.shields.io/badge/Desktop%20%2B%20Android-14213d)](#get-jotdrop-for-joplin)

</div>

> ### Free. No account needed. The cloud is your choice.
>
> JotDrop for Joplin costs nothing and needs no sign-up. It adds a board to the Joplin you already use, and your notes keep using Joplin's own sync, whichever sync target you chose. It only talks to the internet if you connect JotDrop Cloud yourself, to bring in notes from the JotDrop app or to share a note by link.

---

## Why JotDrop for Joplin? A Google Keep view for your notes

Joplin is great at keeping everything: notebooks, Markdown, sync on your terms. What it doesn't have is that quick, visual overview where a thought lands on a card and you see it at a glance. JotDrop adds exactly that, and leaves the rest of Joplin alone:

- **Every note is a card.** Open the board and the notes you already have show up, in Keep-style columns. No import and no second copy.
- **See more, open less.** Read a shopping list, tick an item and spot a due date without opening the note.
- **Your own order.** Drag a card to where you want it, and it stays there.
- **Still just Joplin.** Your text stays in your note. Notebooks, tags, search, sync and your end-to-end encryption settings all stay the same.
- **Desktop and phone.** The same board on Joplin desktop and Joplin for Android.
- **Open source.** MIT-licensed. Read the code, run it, change it.

## See it in action

<p align="center">
  <img src="https://raw.githubusercontent.com/Diexar-Labs/joplin-plugin-jotdrop/main/images/demo.webp" alt="Animation of the JotDrop board in Joplin: ticking a checklist item on a card, pinning a note, choosing a color, dragging a card to a new place and searching all notes" width="820" />
</p>

Tick a task, pin a note, pick a color, drag a card, find a note by a word inside it. That's the real plugin in Joplin desktop, with made-up demo notes.

## All the little things, at a glance

<p align="center">
  <img src="https://raw.githubusercontent.com/Diexar-Labs/joplin-plugin-jotdrop/main/images/board.webp" alt="JotDrop card view in Joplin desktop with pinned notes on top and colorful note cards below" width="820" />
</p>

A card shows what matters: the title and text, ticked tasks with a line through them, the first photo as a cover, other attached files (a PDF, a spreadsheet) as chips with their name and size, one chip per website you linked to, your tags and a due date. Pinned cards get a strip of tape and stay on top.

## Get JotDrop for Joplin

| Where | How |
| --- | --- |
| **Joplin desktop** | **Tools > Options > Plugins**, search for **JotDrop**, install, restart Joplin if it asks |
| **Joplin for Android** | **Configuration > Plugins**, **Enable plugin support**, search for **JotDrop**, install |

Then open the board:

- **Desktop:** click the board button in the editor toolbar, or **View > Open JotDrop board**.
- **Android:** tap the puzzle button at the top, then **Open JotDrop board**.

The first time, JotDrop creates a notebook called **JotDrop** with one note in it. That note is the board. Quick notes go to this notebook too, unless you have filtered the board on another notebook. On desktop the board opens when Joplin starts from then on; you can turn that off under **Options > JotDrop**. On Android you open it from the puzzle button, so it never lands on top of a note you had just opened; you can switch opening at start on under **Configuration > JotDrop**. To remove the launcher from the mobile plugin panel, turn off **Show the JotDrop plugin panel** there and restart Joplin. Once created, the board note remains available in the JotDrop notebook.

Under **JotDrop** settings, **Notebook when opening the board** and **Tag when opening the board** choose the starting filters. They default to **(All notes)** and **(No tag)**, and can be used together. Opening a card and going back keeps your current filters and search. A deleted notebook or tag falls back to the default. Restart Joplin to see newly created notebooks and tags in the setting lists.

**Show URLs, tags and attachments at the bottom of cards** is on by default. Turn it off under **JotDrop** settings to hide link, tag and file chips on cards; the notes and their attachments stay available when opened.

**Show images on cards** is on by default. Turn it off under **JotDrop** settings to hide the photo or drawing at the top of a card; the picture stays in the note.

**Straight cards** is off by default. Turn it on under **JotDrop** settings for cards without the tilt, the folded corner and the tape; a pinned card keeps its pushpin, and the card colours stay.

**Checklist tools in the Markdown editor** is on by default. It adds a handle to drag a task and a cross to delete it in Joplin's Markdown editor. Turn it off under **JotDrop** settings to leave the editor as Joplin made it. A changed setting applies when you open the note again.

**Move checked items to the bottom** is off by default. Turned on, a task you tick moves below the open tasks of its list, on the board and in the Markdown editor, and moves back up when you untick it. This changes the order of the lines in the note. When Joplin draws the boxes in the editor (Joplin's own setting **Markdown editor: Render markup in editor**), the ticked tasks also get a header such as **3 checked items** that folds them away, and a row **+ List item** adds a task at the end of the open ones.

Requires Joplin 3.5 or newer. On iPhone and iPad, Joplin only allows the plugins it recommends itself, so JotDrop is not available there.

## Features

### Organize

- **Pin** what matters to the top.
- **Ten soft paper colors**, each with its name, so you never have to rely on color alone.
- **Your own order.** Drag with the mouse, or on a phone hold a card for a moment first. Cards stay where you put them, also when you tick something.
- **Edited notes on top, if you like.** Turn on **Options > JotDrop > Move a note to the top of the board when you edit it**. Ticking a checkbox or setting a reminder on the board still leaves the card where it is.
- **Back where you were.** Open a card and go back, or leave the board with Joplin's Back button and return, and the board shows the spot where you left it. Far down a long board, the arrow button in the corner takes you straight back up to the search and filters.
- **Archive.** Move a card off the board without deleting anything, and bring it back whenever you like.

### Capture

- **Take a note.** A note bar at the top of the board, like in Keep. A new note has the same options as one that is already there: a checklist, lists, bold and other formatting, a color, a pin, a reminder, tags and a place in the Paper drawer. On Joplin desktop also **Attach file** and a drawing.
- **Tick checklists on the card.** ☐ becomes ☑, and your note is updated.
- **Checklists in Joplin's Markdown editor.** A handle to drag a task, a cross to delete it, and Alt+Up and Alt+Down to move the item with the cursor. Ticking a task also ticks the tasks under it. On Joplin desktop, Joplin for Android and Joplin Web. [Settings above](#get-jotdrop-for-joplin).
- **Reminders.** Pick later today, tomorrow, next week or your own moment. JotDrop uses Joplin's own to-do alarm, so the reminder also works without the board.
- **Share by link.** Send someone a read-only copy of a note, or a shopping list they can tick off in their browser. Needs JotDrop Cloud on Joplin desktop. [More below](#share-a-note-by-link).
- **Ask JotDrop**, an optional AI assistant with your own key, on Joplin desktop and Joplin for Android: ask about your notes, add to a list, make a note or summarize one. On the desktop it can also write out a voice memo, read a photo, or put a receipt in the Paper drawer. "This week" writes a short overview of your week, "Find duplicates" finds notes that look alike on your computer or phone without AI, and "Merge with AI" combines two of them. A change to a note waits until you apply it. [More below](#ask-jotdrop-ai-with-your-own-key).

### Find

- **Full-text search** through all your notes, using Joplin's own search index.
- **Filter** by notebook and by tag, with one tap.
- **Fast with many notes.** Tested with 5,000 notes on desktop and 2,000 on Android: the board only fetches the cards near your screen.

### Look

- **Light and dark**, following your Joplin theme.

<table>
  <tr>
    <td align="center" width="50%">
      <img src="https://raw.githubusercontent.com/Diexar-Labs/joplin-plugin-jotdrop/main/images/colors.webp" alt="Choosing a named color for a note card in the JotDrop board for Joplin" />
      <br/><sub>Every color has a name.</sub>
    </td>
    <td align="center" width="50%">
      <img src="https://raw.githubusercontent.com/Diexar-Labs/joplin-plugin-jotdrop/main/images/reminder.webp" alt="Setting a reminder on a note card with Joplin's own to-do alarm" />
      <br/><sub>Reminders run on Joplin's own alarm.</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="https://raw.githubusercontent.com/Diexar-Labs/joplin-plugin-jotdrop/main/images/search.webp" alt="Searching all Joplin notes from the JotDrop board" />
      <br/><sub>The note you can't find, found.</sub>
    </td>
    <td align="center" width="50%">
      <img src="https://raw.githubusercontent.com/Diexar-Labs/joplin-plugin-jotdrop/main/images/screenshot-board.png" alt="The JotDrop board in Joplin's dark theme" />
      <br/><sub>Follows your Joplin theme, dark included.</sub>
    </td>
  </tr>
</table>

## On your phone

Joplin for Android's own note list only shows titles. With JotDrop you get the whole board, with your thumb.

<table>
  <tr>
    <td align="center" width="33%">
      <img src="https://raw.githubusercontent.com/Diexar-Labs/joplin-plugin-jotdrop/main/images/phone-board.webp" alt="JotDrop card view on Joplin for Android with pinned notes and a note bar" />
      <br/><sub>Pinned on top, the rest below.</sub>
    </td>
    <td align="center" width="33%">
      <img src="https://raw.githubusercontent.com/Diexar-Labs/joplin-plugin-jotdrop/main/images/phone-more.webp" alt="Note cards with photos, tags and due dates in JotDrop for Joplin on Android" />
      <br/><sub>Photos, tags and due dates on the card.</sub>
    </td>
    <td align="center" width="33%">
      <img src="https://raw.githubusercontent.com/Diexar-Labs/joplin-plugin-jotdrop/main/images/phone-reminder.webp" alt="Setting a reminder from a card in JotDrop for Joplin on Android" />
      <br/><sub>Remind me later, in two taps.</sub>
    </td>
  </tr>
</table>

**Allow notifications.** On Android 13 and newer, allow notifications for Joplin in your phone settings. Joplin only asks for this in its own alarm screen and a plugin cannot ask for it, so without it a reminder set from the board stays silent.

## From the JotDrop app into Joplin

The [JotDrop Android app](#the-jotdrop-android-app) is made for catching things on the go: share a link from any app, dictate, record a voice memo, turn a photo into text. Connect JotDrop Cloud, and all of that shows up on your Joplin board as ordinary notes.

> Speak a thought into your phone. It travels end-to-end encrypted through JotDrop Cloud. Joplin on your desktop brings it in as a normal note, and Joplin's own sync takes it to your other devices.

**Connect in a minute**

1. In the JotDrop app, open **JotDrop Cloud** and tap **Create pairing code**. On [app.jotdrop.net](https://app.jotdrop.net/) you find it under **Connected devices**.
2. On the board in Joplin desktop, click **JotDrop Cloud** at the top and paste the code.
3. Choose which notes come in:
   - **Only new notes.** What is already in your cloud stays out of Joplin. This is the default, so nobody's Joplin fills up by surprise.
   - **Everything.** All notes already in your cloud come in too.

The button then shows **✓ Cloud**. Click it to see how it is going, to check right away, or to disconnect. Disconnecting keeps the notes that came in.

**What comes along:** text, photos, voice memos (they play on the card), other files, colors, pins, labels and hashtags as Joplin tags, and reminders as Joplin's to-do alarm.

**Who wins:** your Joplin. A note you edited or removed in Joplin is never overwritten or brought back. As long as you did not touch it, a change in the app updates it here. A note you delete in the app stays in Joplin.

**Good to know**

- **It goes one way.** Notes you make in Joplin do not go to the JotDrop app. The one exception is a note you [share by link](#share-a-note-by-link) yourself.
- **Desktop does the fetching, while Joplin is open.** It looks every 30 seconds. Notes made while Joplin is closed come in after you open it. On Joplin for Android you see them through Joplin's own sync; connecting from Android itself is not possible.
- **Connect one computer.** Joplin's own sync takes the notes to your other devices. A second connected computer makes no duplicate notes, but if both bring in the same photo before they sync, Joplin can add a note called "Attachment conflict".
- **Encryption ends at your Joplin.** On the way through JotDrop Cloud a note is end-to-end encrypted. Once it is a Joplin note, Joplin's settings apply: its own end-to-end encryption is optional and off by default, so turn it on if your sync target should not read your notes.
- **Joplin counts as a device.** So does every other app or browser you connect, and how many of them sync depends on your plan. If your plan syncs fewer devices than you have signed in and this Joplin is not one of them, it goes on hold. The cloud button then shows "⚠ Cloud" with the reason, no new notes come in, and the notes already in Joplin stay. Choose your devices in the JotDrop app or on app.jotdrop.net, under Devices. Joplin checks again every 30 minutes, or when you press **Check now**. Attachments follow your plan's file size. See [the plans](#jotdrop-cloud).
- **Repeating reminders** come in with their first date only.
- **Archive and trash** in the app stay out of Joplin.

## Share a note by link

On Joplin desktop with JotDrop Cloud connected, every card has a **Share by link** button. You get two choices:

- **Send a copy (read only).** Anyone with the link can read the note's text in a browser, without an account. Photos and other attachments stay behind, and later changes to the note are not in the copy.
- **Share a live list.** This one is for a note with a checklist. Anyone with the link can tick items and add items, without an account, and types a name so you see who did what. Their ticks come into your Joplin note, and what you tick goes to the list. The card then says **Live list link**.

Choose how long the link works, click **Make link** and send the link yourself. Under **Your links** you can copy a link again, see who ticked or added what, and end a link.

**Good to know**

- **The key is in the link.** The note is encrypted on your computer before it goes to JotDrop Cloud. The key is only in the part of the link after the #, and browsers never send that part to the server, so the server cannot read the note. Anyone who has the link can, including people they pass it on to.
- **A name is not proof.** A guest can type any name.
- **Only the note you share goes to the cloud.** Your other Joplin notes stay out of it.
- **A live list keeps up while Joplin desktop is open.** It checks every 30 seconds. Guests can tick while Joplin is closed, and their ticks come into the note once you open it again. On Joplin for Android you tick in the note as usual: Joplin's sync takes that to your desktop, and the desktop passes it on to the list.
- **Move the note to the trash and its live list link ends.** You can also end a link yourself under **Your links**.
- **What someone saw stays seen.** An ended link no longer opens, but you cannot take back what a guest already read or copied.
- **Free plan:** one link at a time, for 7 days. **Plus:** up to 100 links, for 1, 7 or 30 days or until you remove it.
- **A live list made in Joplin stays with Joplin.** The JotDrop app and the web app show it under your links, but only Joplin desktop keeps it in step with the note.

## Ask JotDrop: AI with your own key

On Joplin desktop and Joplin for Android, JotDrop has an optional AI assistant. Select **Ask JotDrop** at the top of the board, or the sparkles on a card, and ask in your own words: "what was the wifi code at grandma's?", "put milk and bread on the shopping list", or "summarize this note".

- **Your own AI service and key.** Claude, OpenAI, Gemini, OpenRouter, Ollama on your own computer, or an OpenAI-compatible address such as LM Studio. Choose it under **Settings** in the Ask JotDrop window. Ask JotDrop is free; a paid AI service bills you for what you use.
- **You see what goes along.** Before you send, the window lists the notes that go with your question: at most 20 notes with words of your question, found with Joplin's own search index in all your notebooks, the same notes the board shows. Clear a note to keep it out. While answering, the AI can read more of the notes that match your question, and afterwards the window tells you which ones. Notes in the trash never go along. On Joplin desktop with JotDrop Cloud connected, notes with a live list link stay out unless you allow them.
- **This week.** The **This week** button in the Ask JotDrop window writes a short overview of your week: what you worked on, what is still open, which reminders are coming up and what expires. JotDrop picks the notes on your computer or phone (changed in the last 7 days, a reminder in the next 7 days or an expiry date within 30 days, at most 40) and shows you the list first, so you can clear any of them. Only the title, the first line, the open checklist items, the time of the last change, the reminder and the expiry date of each note go along, not the whole note. The AI cannot change anything.
- **Find duplicates.** **Find duplicates** at the top of the board compares your notes on your computer or phone, without AI, and sends nothing. It finds notes with the same text, notes that are almost the same, and a short note pasted into a longer one. For each pair you can compare the two, move one to Joplin's trash (the button names the note, and it is never the longer one), or keep both. Your "Keep both" choices stay on that device and do not sync. On Joplin desktop with JotDrop Cloud connected, notes with a live list link are left out. **Merge with AI** is a separate choice for one pair: it sends those two notes, in full, to your AI service. The new text replaces the newer note only after you apply it, and the older note goes to the trash only when you select that.
- **Changes wait for you.** A new note is made at once. Adding to a note, replacing its text, its tags, a reminder or an expiry date first shows you the change, with + and - before each line, and you apply it or not. Ask JotDrop cannot delete, archive or share notes.
- **Straight to the service you picked.** Your request and the notes that go along travel from Joplin on your computer or phone to that service, with your own key. No JotDrop server sits in between. On Joplin desktop the key is kept in Joplin's secure storage on that computer, not in your notes, and it does not sync. JotDrop Plus can keep one AI key for all your devices in the web app, the Android app and the Obsidian plugin, but this plugin is not part of that: here you add the key yourself on each device. The service handles your request under its own terms. Some services may use what you send to improve their products, Google for example on the free tier of the Gemini API outside the EEA, Switzerland and the UK, so read the terms of the one you pick. With Ollama or another model on your own computer, your request and notes stay on that computer.
- **Photos, PDFs and voice memos, only when you pick them.** When you ask about a note, its attached photos, PDFs and recordings show in the list, unticked. Tick one and it goes along with your question, as it is. On a card with such a file, the sparkles menu also has **Transcribe with AI**, **Read photo with AI** and **Receipt to Paper drawer…**. Each sends that one file with a fixed request: no other notes, and the AI cannot change anything. A receipt opens a screen with the title, shop, amount and day of purchase it found. You check it, choose how long to keep the receipt (1, 2, 3, 5 or 7 years), and nothing is saved until you select **Apply**. Not every service reads every kind of file. Claude cannot listen to recordings. OpenAI can write one out but not answer questions about it. Gemini can do both. The window tells you before you send. Photos go as JPEG, PNG, WebP or GIF up to 4 MiB. A photo or recording can hold other people's details, so only send what you may share.
- **Answers say where they come from.** In the window, each answer names the service and model that wrote it. If an answer is wrong or strange, **Report** lets you mail it to us. The report holds your question and the answer, not your notes or your key.

On **Joplin for Android** Ask JotDrop works the same way, with a few differences:

- **The key is not encrypted on the phone.** Joplin for Android keeps it in its own app data and does not use Android's key store for it. Android keeps that data away from other apps, but someone who gets into it, on a rooted phone for example, could read the key. It does not sync and never goes into your notes. You add it on each device.
- **Notes with a live list link can go along.** Only Joplin desktop with JotDrop Cloud connected knows which notes have one. On Android, and on a desktop without the cloud, such a note goes along like any other note that matches. Clear it in the list before you send if you want to keep it out. The same goes for This week and Find duplicates.
- **No files from the phone.** Joplin for Android does not let a plugin read attached files, so photos, PDFs and recordings cannot go along there, and the card menu has no file actions. The window lists the files with that reason. Use Joplin on your computer for them.
- **Ollama only on the phone itself.** On a phone, Ollama or another http address means a model running on that same phone. For a service somewhere else, use an https address.

## How it works

JotDrop for Joplin is deliberately simple plumbing:

- **The board is one special note** that Joplin shows as a full-screen view. It stays out of the cards itself.
- **Your text is not touched** by color, pin, archive or a card's place. Those are stored as plugin data on the note, and they travel along with Joplin's own sync and its end-to-end encryption, when you turn that on.
- **Ticking a box or writing a quick note** does change your note, because that is what you asked for. It stays a normal Joplin note.
- **A reminder** is the one thing that changes how a note behaves in Joplin. Joplin only has alarms for to-dos, so a plain note becomes a to-do when you set one. Remove the reminder and it is a plain note again.
- **Everything on your computer goes through Joplin's plugin API.** Without JotDrop Cloud and Ask JotDrop the plugin makes no network requests and needs no account.
- **With Ask JotDrop turned on,** the plugin contacts the AI service you picked only when you send a request or load its list of models. An attached file goes along only when you pick it. Find duplicates never contacts anything; only "Merge with AI", for the pair you pick, and "This week", with its digest, do.
- **With JotDrop Cloud connected,** Joplin desktop asks the cloud for new notes every 30 seconds. It decrypts them on your computer with a key the server never sees. Its data about what came in stays in the plugin's own folder. Nothing goes back to the cloud, except a note you share by link yourself.

Uninstall the plugin and your notes are still your Joplin notes. Only the board note and its notebook stay behind, and you can delete those.

## The rest of JotDrop: Android app and JotDrop Cloud

The plugin mentions these too: the JotDrop Cloud window lists where else JotDrop runs, and on the desktop the board can show one card about the Android app. Close the card and it stays away; with the Android app on your JotDrop Cloud account it does not show. The texts are part of the plugin, and there are no ads for other companies.

JotDrop for Joplin is part of [JotDrop](https://jotdrop.net/), the private Google Keep alternative. You don't need any of the below to use the board. It is there if you want to [catch notes on your phone and find them in Joplin](#from-the-jotdrop-app-into-joplin), if you ever want Keep-style notes outside Joplin, or for someone you know who does.

### The JotDrop Android app

A separate, native notes app with the same kind of cards. Share links, text and images to it from any app, dictate, record a voice memo, turn a photo into text, and set repeating reminders. Your notes are plain Markdown files in a folder on your phone, and it works without an account.

<table>
  <tr>
    <td align="center" width="33%">
      <img src="https://raw.githubusercontent.com/Diexar-Labs/joplin-plugin-jotdrop/main/images/app-board.webp" alt="JotDrop Android app, a Google Keep alternative, with voice memo, checklist and photo cards" />
      <br/><sub>Voice memos, lists and photos on cards.</sub>
    </td>
    <td align="center" width="33%">
      <img src="https://raw.githubusercontent.com/Diexar-Labs/joplin-plugin-jotdrop/main/images/app-more.webp" alt="Link previews, reminders and repeating reminders on cards in the JotDrop Android app" />
      <br/><sub>Link previews and repeating reminders.</sub>
    </td>
    <td align="center" width="33%">
      <img src="https://raw.githubusercontent.com/Diexar-Labs/joplin-plugin-jotdrop/main/images/app-menu.webp" alt="The side menu of the JotDrop Android app with labels, archive, trash and JotDrop Cloud" />
      <br/><sub>Labels, archive, trash and Cloud.</sub>
    </td>
  </tr>
</table>

Get it on [Google Play](https://play.google.com/store/apps/details?id=com.diexar.keepcapture), where it updates by itself, or as an APK from the [JotDrop releases on GitHub](https://github.com/Diexar-Labs/jotdrop/releases). There are also a [JotDrop plugin for Obsidian](https://community.obsidian.md/plugins/jotdrop), a [web app](https://app.jotdrop.net/) and a [Chrome clipper](https://chromewebstore.google.com/detail/jotdrop-web-clipper/mkgcicjljogifeaccaclbcoemllmgjfo) that works together with the Obsidian desktop plugin.

### JotDrop Cloud

The optional, end-to-end encrypted sync for the JotDrop app, the Obsidian plugin and the web app, and the way their notes reach Joplin. Each note and attachment is encrypted on your device with AES-256-GCM before it leaves, so the server holds no readable copy. It does see account details such as your email address, your devices and the size and time of your files. A time machine lets you look back at an earlier moment and restore it.

| | **Free** | **Plus** |
| --- | --- | --- |
| Encrypted cloud storage | 250 MB | 10 GB |
| Devices that sync | Limited | No plan limit |
| Largest synced file | 25 MB | 200 MB |
| Time machine | 30 days | Full available history |
| End-to-end encryption | Included | Included |

Current prices are on the [JotDrop pricing page](https://jotdrop.net/#pricing). The free plan needs no payment details. All of it is explained in the [JotDrop repository](https://github.com/Diexar-Labs/jotdrop#jotdrop-cloud).

**Joplin users:** your Joplin notes do not go to JotDrop Cloud, unless you [share one by link](#share-a-note-by-link). Notes from the app only travel from the cloud into Joplin, and Joplin's own sync keeps doing the rest. Want to move notes to JotDrop instead? Export them from Joplin as Markdown with resources (not JEX) and import them in JotDrop.

## FAQ

**Is there a card view or grid view for Joplin?**
Yes, that's what this plugin is. Joplin's own note list stays as it is; JotDrop adds a full-screen board that shows all your notes as cards, on desktop and Android.

**Does it change my notes?**
Color, pin, archive and order are stored as plugin data, so your text stays untouched. Ticking a checkbox updates that line in the note, and a reminder makes the note a to-do until you remove the reminder.

**Does it work with my sync?**
It sits on top of Joplin's own sync, so it follows whichever target you use. We tested it between desktop and Android over WebDAV, and between two desktops through a shared folder.

**Are my notes encrypted?**
That is up to your Joplin settings. Joplin's end-to-end encryption is optional and off by default. Turn it on in Joplin and the plugin data travels with it.

**Do I need a JotDrop account or JotDrop Cloud?**
Not for the board. Without JotDrop Cloud the plugin has no account and no server, and without Ask JotDrop no network requests of its own. You only need the cloud to bring in notes from the JotDrop app or to share a note by link. Every app and browser you connect counts as a device. The free plan limits how many devices sync; JotDrop Plus has no limit. Ask JotDrop needs no JotDrop account either, only a key from the AI service you pick, or a model on your own computer.

**Does JotDrop see what I ask Ask JotDrop?**
No. Your request and the notes that go along travel from Joplin on your computer or phone straight to the AI service you picked, with your own key. With a local model such as Ollama on your own computer, they stay on that computer.

**Can Ask JotDrop read a photo, a PDF or a voice memo?**
On Joplin desktop, yes, when you tick the file or use **Transcribe with AI**, **Read photo with AI** or **Receipt to Paper drawer…** on its card. The file goes straight to the AI service you picked, and only that file. On Joplin for Android files cannot go along, because Joplin does not let a plugin read them there.

**Does Find duplicates send my notes anywhere?**
No. Find duplicates compares your notes on your computer or phone, without AI. Only "Merge with AI", which you start yourself for one pair, sends those two notes to your AI service. "This week" sends a short digest of the notes it shows you first, not the notes themselves. The pairs you keep with "Keep both" stay on that device and do not sync.

**Can notes from the JotDrop app appear in Joplin?**
Yes. [Connect JotDrop Cloud](#from-the-jotdrop-app-into-joplin) on Joplin desktop and they come in as ordinary notes. It goes one way, and whatever you changed in Joplin stays as you left it.

**Can I share a note with someone who doesn't use Joplin?**
Yes, on Joplin desktop with JotDrop Cloud connected. [Share it by link](#share-a-note-by-link) as a read-only copy, or as a live list they can tick off in any browser.

**Are notes from JotDrop Cloud still encrypted in Joplin?**
On the way, yes, end to end. In Joplin they are normal notes, so Joplin's own encryption setting applies.

**Does it work on iPhone or iPad?**
No. On iOS, Joplin only allows the plugins it recommends itself.

**Why is there an extra note called JotDrop?**
That note is the board. Joplin shows it as the full-screen view, and it never appears as a card.

**Will it keep up with thousands of notes?**
We tested it with 5,000 notes on desktop and 2,000 on Android. The board only fetches the cards near your screen.

## Known issues

- **Two devices, one note.** If two devices change the plugin data of the same note before they sync, only the change of the device that syncs first stays. This is about colors, pins and order, not about your text.
- **Long words on a phone.** A long word in a card title can break in the middle of the word.
- **First open.** The first time, you open the board yourself. After that it opens when Joplin starts on desktop; on Android you open it from the puzzle button.
- **Renamed and edited at once.** A note that gets a new file name and new text in the same sync comes in as a new note. The JotDrop app does not rename notes when you edit them.

## Contributing

This is a project shared in the open. Bug fixes, translations and small features that keep JotDrop simple are welcome. For bigger ideas, open an issue first to talk about it.

## Contact

- Bugs and ideas: [open an issue](https://github.com/Diexar-Labs/joplin-plugin-jotdrop/issues/new). Issues are public, so never paste passwords or private notes.
- Anything else: hello@jotdrop.net

## Build

Requires Node.js 20 or newer.

```sh
npm ci
npm run typecheck
npm test
npm run build        # dist/ and publish/net.jotdrop.joplin.jpl
npm run check:shared # is the shared card and cloud code still the same as JotDrop's?
```

For development, start Joplin desktop with `--dev-plugins <path to dist>`.

## Credits

Built by [Diexar Labs](https://github.com/Diexar-Labs) on [Joplin's plugin API](https://joplinapp.org/help/api/get_started/plugins). Inspired by Google Keep (the good parts). JotDrop is an independent project and is not affiliated with Joplin or Google.

The sample video card in the Android app photos shows *Big Buck Bunny* by the Blender Foundation, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), used without endorsement.

## License

MIT. See [LICENSE](LICENSE).
