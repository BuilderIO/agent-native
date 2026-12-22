# Searching two inboxes in Agent-Native Mail

On December 20, 2026 we checked how Mail combines two sets of matching messages. We ran the [search action](https://github.com/BuilderIO/agent-native/blob/6283471f7acc1e9df827384fc233993a8a7dc1fc/templates/mail/actions/search-emails.ts) and its [uncached account lookup](https://github.com/BuilderIO/agent-native/blob/6283471f7acc1e9df827384fc233993a8a7dc1fc/templates/mail/server/lib/google-auth.ts#L1849-L1938) locally. The two mailbox responses were simulated. No accounts were connected.

## What came back

We used the same sender, subject and thread ID in both inboxes. The work inbox had an unread message from November 1 and a read message from November 3. The club inbox had one read message from November 2.

| Search                                | Expected and observed                                                        |
| ------------------------------------- | ---------------------------------------------------------------------------- |
| Both accounts                         | Work first with two messages and one unread, then club with one read message |
| Work only                             | One conversation with both work messages                                     |
| Club only                             | One conversation, marked read                                                |
| Both with a one-result limit          | Only the work conversation, which had the newest message                     |
| Club unavailable                      | An error identifying the club inbox                                          |
| Work only with club still unavailable | The work conversation returned normally                                      |

## How to repeat the check

Use the [isolated search tests](https://github.com/BuilderIO/agent-native/blob/6283471f7acc1e9df827384fc233993a8a7dc1fc/templates/mail/actions/search-emails.spec.ts) as a starting point. Supply the two synthetic clients from getClientsWithErrors. Use the uncached listing function, return the matching messages above from fetchAccountThreads and supply the originating account when converting each message. Set the query to `from:marina@example.invalid` and enable counts. For the last two checks, have the club fetch throw an error. Check the accounts requested as well as the returned messages.

This checks grouping, ordering, account selection and error handling. It does not test Gmail’s matching, permissions, the search interface or speed. Separately, we expanded the address details of a sample invitation in the [Mail reader](README.md#repeat-the-checks).
