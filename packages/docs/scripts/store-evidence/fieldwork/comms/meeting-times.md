# When two hosts can meet

On December 20, 2026 we ran eight offline checks against Agent-Native Calendar’s [co-host selection](https://github.com/BuilderIO/agent-native/blob/6283471f7acc1e9df827384fc233993a8a7dc1fc/templates/calendar/server/lib/booking-host-availability.ts#L57-L105), [conflict handling](https://github.com/BuilderIO/agent-native/blob/6283471f7acc1e9df827384fc233993a8a7dc1fc/templates/calendar/server/handlers/bookings.ts#L709-L906) and [meeting times](https://github.com/BuilderIO/agent-native/blob/6283471f7acc1e9df827384fc233993a8a7dc1fc/templates/calendar/server/handlers/bookings.ts#L1010-L1117). We used synthetic settings and free/busy responses, an empty bookings table and a clock fixed at March 1, 2027 at noon UTC. No Google account was connected, no booking page was published and nobody received an invitation.

## Three Mondays

The organizer in Los Angeles works 9 am to noon on Mondays. The required co-host in London works 4 to 6 pm. Both added each other to their calendar views and saved their hours. Meetings last 30 minutes and can start on the hour or half hour. Minimum notice was zero and the booking window was 45 days.

| Date in 2027 | Los Angeles starts             | London starts                |
| ------------ | ------------------------------ | ---------------------------- |
| March 8      | 9:00 and 9:30 am               | 5:00 and 5:30 pm             |
| March 15     | 9:00, 9:30, 10:00 and 10:30 am | 4:00, 4:30, 5:00 and 5:30 pm |
| March 29     | 9:00 and 9:30 am               | 5:00 and 5:30 pm             |

The cities change their clocks on different Sundays. A one-hour change in the time difference doubled the number of half-hour starts in this example. We checked the returned UTC timestamps against the local operating system’s time zone conversions.

## Five more checks on March 15

1. Give the London co-host a meeting from 4:30 to 5 pm. The 9:30 am Los Angeles start disappears, leaving three.
2. Add a ten-minute buffer on both sides of that meeting. A 9 am appointment ends too close to the meeting and a 10 am appointment starts too soon after it. Only 10:30 am remains.
3. Keep the meeting, remove the buffer and make the calendar connection one-way. The busy time still blocks one start. The co-host’s working hours no longer narrow the organizer’s schedule, leaving five starts.
4. Remove the meeting too. All six starts in the organizer’s three-hour window return.
5. Restore the two-way connection but omit the co-host’s free/busy response. The conflict check reports availability unavailable.

The [CSV](../../../../public/store-preview/samples/meeting-times.csv) lists the starts in the five cases with both hosts’ hours applied and complete free/busy information. The one-way and unavailable cases are controls. The earlier [sample event search](README.md#december-20-component-checks) and holiday views were separate checks. We did not test Google’s live appointment scheduler or compare speed.
