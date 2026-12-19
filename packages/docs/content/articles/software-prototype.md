---
slug: software-prototype
type: how-to-guide
title: How to create a software prototype
seo_title: How to create a software prototype, step by step
og_line: A clickable class booking prototype
meta_description: "Build a four-screen booking prototype in Agent-Native Design. Copy the prompt, connect the screens, and test a full class and a simulated payment."
og_image: https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2F46d5943cd1684f488a221ffa61d1dae5
published: 2026-11-01
updated: 2026-12-19
author:
  name: Vishwas Gopinath
  url: https://x.com/CodevolutionWeb
  same_as:
    - https://x.com/CodevolutionWeb
app: Design
cta:
  label: Start a prototype
  url: https://design.agent-native.com
  heading: Create a software prototype with Agent-Native Design
  prompt: |-
    Build a clickable phone prototype for Juniper Yoga with four screens. Use sample data only. Never process a payment or reserve a real spot.

    1. Show Thursday’s classes. Mark Lunchtime Stretch with Tom Okafor at 12:15 ($18) as full and disable booking for it. Make Slow Flow for Beginners at 18:00 with Mei Chen available for $22 with four spots left. Include Yin and Restorative with Live Cello and Candlelight with Ana Ruiz at 19:30 ($26, 75 minutes).
    2. Tapping Slow Flow opens its details. Show 60 minutes, Studio 2, the price and a Book this class button.
    3. Open Book your spot with Drop-in ($22) selected. Show the price in the button, Pay $22 and book. Include a five-class pass ($95) and a monthly pass ($129). Update the button amount when the choice changes. Let me go back to the selected class.
    4. On confirmation, repeat the class, time and studio. Add Back to classes. Keep the same booking details throughout. Skip sign-up and settings.
use_case: ai-prototype-generator
images:
  - dark: https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2F99b41f94b8af4c068a92ae2a844f7181
    light: https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2F7f1127131621442cb815a93fc2f4a2ea
    alt: The finished yoga studio booking prototype, three of its four phone screens side by side. They show the class list, a class's details with a "Book this class" button, and the booking confirmation.
  - dark: https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2Fee09eb7bbd424379a63e662f1259a569
    light: https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2F0d8204c007094660b63c9e168f8816ed
    alt: The Design home screen with the yoga studio prompt typed into the prompt box, listing the four screens of the booking flow.
  - dark: https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2F575a8e541c004d12b66da48fe486fe83
    light: https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2Fbac90d0af90942c98d4f11a7132768dd
    alt: "The yoga app's four screens side by side in a design tool: the class list, class details, Book your spot and the confirmation."
  - dark: https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2Fae75c1a5f98f420ca2634ad03e6ad6a6
    light: https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2Fdce86e1493184ff5a8b69df80330ef73
    alt: The yoga app's class list with realistic classes, teachers, times and prices, one long class name, and one class marked full.
  - dark: https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2F26291c6bc36f4375b34f3879a61ccf45
    light: https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2Fbdfb0befe28949dcbb94dac068e84cff
    alt: The whole Design editor with the yoga app's four screens on the canvas. The agent chat on the left has added the studio address to the class details screen, which is selected, and the Design tab is on the right.
  - dark: https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2Fe0396cb82f1c46a9a5acd6247a478225
    light: https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2Fa0fa368ba87d4b0fbc323ec10de9f277
    alt: The Design editor menu with Export open. The submenu includes Download HTML, Download ZIP, Download PDF (all screens) and Copy agent prompt, next to the yoga app's class details screen.
faqs:
  - q: "Can I test a prototype on my own?"
    a: "Yes. Walk through the main task, try an unavailable option and go back to change a choice. That catches broken links and inconsistent details. To find out whether the labels make sense to someone new, watch another person try the task without coaching."
  - q: "Can I make a prototype on paper?"
    a: "Draw one screen per sheet. When someone points to a button, put the next sheet in front of them. If they tap Back, bring back the previous sheet with their earlier choice marked."
  - q: "How is this different from a working app?"
    a: "The confirmation screen in this prototype shows what a successful booking would look like. A working booking app would also need to check availability, reserve a spot, process payment and handle failures."
---

A software prototype lets you try a task before you build the system behind it. Here you’ll make a four-screen mobile app where a student can choose a yoga class, check the price and see a booking confirmation. No money changes hands.

![The finished yoga studio booking prototype, three of its four phone screens side by side. They show the class list, a class's details with a "Book this class" button, and the booking confirmation.](https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2F99b41f94b8af4c068a92ae2a844f7181)

## Build a clickable booking flow

### 1. Start with a class someone can book

Choose **Copy prompt** above, then **Start a prototype**. Paste the prompt into **Describe what you want to build…** in Agent-Native Design. The example below shows a short brief. The copied version adds the exact classes, prices and times you’ll use to check the result.

![The Design home screen with the yoga studio prompt typed into the prompt box, listing the four screens of the booking flow.](https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2Fee09eb7bbd424379a63e662f1259a569)

If you’re adapting this to your own app, change the item, the choice and the final action together. For a bike rental, for example, replace the class with a bike, the start time with a pickup window and the booking confirmation with a pickup receipt.

### 2. Connect each tap to the right screen

Switch to **Interact**. Start on the class list and try the following taps. If you’re drawing the screens by hand, use the same sequence to connect each button to its destination.

![The yoga app's four screens side by side in a design tool: the class list, class details, Book your spot and the confirmation.](https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2F575a8e541c004d12b66da48fe486fe83)

1. Tap **Slow Flow for Beginners**. Check that the details still show Thursday at 18:00, Mei Chen and $22.
2. Tap **Book this class**. On **Book your spot**, select **Drop-in**. The payment button should say **Pay $22 and book**.
3. Tap **Pay $22 and book**. The confirmation should show the class you chose and where to go.
4. Tap **Back to classes**. You should land on the timetable, ready to choose another class.

If a tap goes straight from the class details to confirmation, select **Book this class** on the canvas and ask the agent to fix just that connection.

> Open Book your spot when I tap this button. Only show the confirmation after I tap Pay $22 and book. Leave the class list alone.

### 3. Try to break the booking

![The yoga app's class list with realistic classes, teachers, times and prices, one long class name, and one class marked full.](https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2Fae75c1a5f98f420ca2634ad03e6ad6a6)

Try the **12:15 Lunchtime Stretch** class. It’s full. Can you still reach the payment screen? If so, ask Design to disable booking for full classes and keep the word **Full** visible beside the time. Try the same class again, then check that the 18:00 class still works.

Select the five-class pass. Does the amount change to $95? Switch back to Drop-in and check that the button returns to $22. Go back from the payment screen. If the app forgets which class you picked, ask it to keep the selected class when returning to the details screen.

Finally, look at the 19:30 class, **Yin and Restorative with Live Cello and Candlelight**. At phone width, the title should wrap without pushing the time or price off the screen. If the price disappears, select that row and ask Design to give the price its own column and wrap only the class name.

### 4. Find out what a new student would miss

Open **Design Preview** and let someone who books classes try it. Give them a goal without naming the buttons.

> You’re free on Thursday evening. Book a single class for less than $25. Where will you go, and when?

Watch where they pause. If they finish booking but can’t tell you where to go, select the class details on the canvas. Ask the agent to add **14 Alder Street** beneath **Studio 2**, then make the same change on the confirmation. Run through the booking again. Can the student find the address both before and after paying?

![The whole Design editor with the yoga app's four screens on the canvas. The agent chat on the left has added the studio address to the class details screen, which is selected, and the Design tab is on the right.](https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2F26291c6bc36f4375b34f3879a61ccf45)

## Hand off the prototype

Open **Export** and choose **Download HTML** to share the screens. Choose **Copy agent prompt** if you’re handing the design to a coding agent. Include a short note about which actions are simulated so the next person knows what still needs to be built.

![The Design editor menu with Export open. The submenu includes Download HTML, Download ZIP, Download PDF (all screens) and Copy agent prompt, next to the yoga app's class details screen.](https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2Fe0396cb82f1c46a9a5acd6247a478225)

For this booking flow, the note could read, “The timetable uses sample availability. Before taking payment, check that a spot is still available. If another student took the last spot, return to the class list and explain what changed.”

## Questions

### Can I test a prototype on my own?

Yes. Walk through the main task, try an unavailable option and go back to change a choice. That catches broken links and inconsistent details. To find out whether the labels make sense to someone new, watch another person try the task without coaching.

### Can I make a prototype on paper?

Draw one screen per sheet. When someone points to a button, put the next sheet in front of them. If they tap Back, bring back the previous sheet with their earlier choice marked.

### How is this different from a working app?

The confirmation screen in this prototype shows what a successful booking would look like. A working booking app would also need to check availability, reserve a spot, process payment and handle failures.
