# Why inbox tab counts can overlap

On December 20, 2026 we passed seven invented messages through the [local conversation builder and tab rules](https://github.com/BuilderIO/agent-native/blob/6283471f7acc1e9df827384fc233993a8a7dc1fc/templates/mail/server/lib/inbox-tabs-server.ts#L42-L159) used by [Agent-Native Mail](https://github.com/BuilderIO/agent-native/blob/6283471f7acc1e9df827384fc233993a8a7dc1fc/templates/mail/actions/list-inbox-threads.ts#L187-L211). We used the code directly, without a connected mailbox, live messages or any email actions. We did not test Superhuman or time the checks.

## Recreate the example

Use a pinned label called Clients and a saved filter called Billing with the query `subject:invoice`. Show the All tab. The first four messages make three conversations. Add a draft, an archived message and a trashed message with “Invoice” in their subjects to check that they stay out of the inbox.

| Conversation              | Inputs                                                                                                                   | Where it appeared        |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------ |
| Invoice for the print run | Read, starred original with the Clients and personal labels. Unread personal reply with the same subject prefixed by Re. | Clients, Billing and All |
| Proof approval            | Unread personal message                                                                                                  | Important and All        |
| New paper colors          | Read newsletter labeled promotions                                                                                       | Other and All            |

## Nine checks

1. All had three conversations. Important, Clients, Billing and Other each showed one.
2. The invoice row used the latest reply, counted two messages and one unread message, and kept the star from the first message.
3. Combining the inbox produced one tab with three conversations.
4. Hiding All left the other four tabs unchanged.
5. Removing the Clients tab kept the invoice in Billing.
6. Removing Billing instead kept it in Clients.
7. Removing both moved the personal invoice conversation to Important.
8. Marking both invoice messages archived in the input left only the request and newsletter in All. Both custom tabs were empty.
9. Removing the original invoice message removed the label match. The reply still matched Billing.

Each change starts from the original sample. The [worksheet](../../../../public/store-preview/samples/inbox-tabs.csv) shows membership by conversation. These checks cover local grouping and filtering, without testing a provider sync or issuing a live archive command. The earlier [address check](README.md#december-20-component-checks) used a separate sample invitation in the reader.
