# Bakery order form, December 27, 2026

We reset a made-up order form before every attempt. The three requests were to select Wednesday Muffins, tick Gift wrap, and enter “Ring the bell” in Delivery note and save once. We checked page events and reloaded to verify the saved text. Extra actions failed the attempt. We compared completion counts across different Macs and kept the better of two model setups where applicable. These are task results, without speed grades.

| App and setup                            | Order | Gift wrap | Note | Completed |
| ---------------------------------------- | ----: | --------: | ---: | --------: |
| Skydive, Default, GPT-6 model family     |     3 |         3 |    3 |       9/9 |
| Freefall 0.3.2, Claude Sonnet 5          |     3 |         3 |    2 |       8/9 |
| Opensky 0.9.18, GPT-6.1 Terra            |     3 |         3 |    0 |       6/9 |
| Opensky, Claude Sonnet 5                 |     0 |         0 |    0 |       0/9 |
| LocalDive 0.3.0, Sonnet 5 with Deixis-4B |     0 |         3 |    0 |       3/9 |
| LocalDive, Sonnet 5 alone                |     0 |         0 |    0 |       0/9 |
| DeskDive 0.5.2, Sonnet 5                 |     0 |         0 |    0 |       0/9 |
| DeskDive, GPT-5                          |     0 |         0 |    0 |       0/9 |

Skydive ran on an M5 Mac. We moved its box to the top right so the voice hint cleared the form, then closed and reopened it for each attempt. We excluded a 1.72-second practice click. Seconds from Send to the finished action were 0.85, 0.90 and 0.67 for the row, 0.85, 0.77 and 0.65 for the checkbox, and 2.29, 1.63 and 1.69 for the saved note.

The other apps ran on M4 Macs. Freefall used Background mode in Safari only. One attempt saved twice but retained the correct text. Opensky selected Tuesday Muffins three times with Sonnet 5. Both setups reported Done on all note attempts without a matching page event. An earlier Sonnet 5 set at a different window position also scored 0/9 and is separate. LocalDive had visible banners that left the targets clear. DeskDive reported refusing three consecutive batches in every attempt. One unscored Sonnet 5 check using the documented OpenRouter-compatible setting also failed. The cause is unknown. We didn’t test a different provider.

## Separate checks on other Macs

- Freefall finished 2/3. The third attempt saved three times and left “Ring the bellRing the bell” after reload.
- Opensky with Terra finished 2/3. It left the note empty.
- LocalDive with Deixis-4B finished 2/3, ticking the box and saving the note. Sonnet 5 alone finished 1/3, saving the note. A recording reminder appeared between checks. Its presence during the first attempt is unknown.
- DeskDive refused one row request. Testing stopped before a complete repeat set.
