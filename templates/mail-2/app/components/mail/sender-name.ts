import {
  findHonorificSpan,
  findNickname,
  hasConnectorWord,
  hasNameSuffix,
  isLastCommaFirst,
  isTooShortToGreet,
  splitNameWords,
  startsLikeAutomatedMailbox,
  startsWithNameParticle,
  stripCourtesy,
  swapCommaParts,
} from "./name-parts";

const roleNames = new Set(
  "abuse accountnotify admin administrator advertising account accounts accountspayable acct action advantage affiliates alert alerts alliance alpha_uk aolwelcomeinfo amazonlocal amazonmom amazonwireless announce apparel appleid approvals apps appstore associates auto autoresponse baby benefitscenter billing blurbs book books bot brandregistrysupport build builds bulletin bulletins buyer cameraconcierge career careers clothing coach confirm confirmation connection connections consumer consumerelectronics consumers contact contactus corpcomms corppasswordreset crier cron customercare customerservice customers customersupport daemon deliveries delivers delivery deliverys demon developer digests disbursement easyjettext ebulletins ejira emarketing email emailoptout endofitem english enquiries error etrade etradenotifications evcal event events express facilities feedback founders foundation gettingstarted globaltravel gtscommunications hackday healthandbeauty healthandsafety hello help helpdesk heroku holidayparty hostmaster icommunications ihelp inbound info information ingest investigate invitation invitations invite invites invoice invoices invoicing ips ipsadmin issues itcommunications itinerary jira jirapp jobs kindle kitchen latest localdeals liaison liaisons linkedin llearn maas360 mail mailbot mailer mailers marketing meditates meeting meetings member members membership merchant message messages mgm_resorts microsoft modification mydetailer newqueue news newsletter newsletters noreply nobody notice notices notification notifications notify offer offers office onlineservice operations ops order orderconfirmation orders oracle oraclewf osmigrations partner partners password passwordreset payments payroll performance pmail post postmaster posts premium primary prime primeclub product_specialists promotion promotions rbs register reminder renewal renewals reply report resolution response results robot root rsvp sales sdamazon security securityteam seller service shop shopin shipping shopping skiset sleeptight snotice stock streaminginstruction submission subscribe subscription subscriptions summary support supplyorders swnalert system systemalert talent talentdevelopment taskmaster team techmark terms tester toc tools tradeinmessages tradingwindows trans transport transaction transship travel ukdeliverytier unknown unsubscribe update updates upgrade vendor vendorcentral verification verify voicemail webcast webmaster website welcome wiki winecom wordpress worldmarket workflow confirmar contato cuenta suporte financeiro notificacion pagos pedido pedidos aktualisierung benachrichtigung benachrichtigungen bestaetigung bestellstatus bestellung bestellbestaetigung kaeufer konto kundenservice rechnungsanfrage verkaeufer versandbestaetigung affiliazione aggiornamento conferma garanzia notifica ordine ordini pagamenti rispondere verifica acheteur annulation commandes dechargement garantie vendeur academy accounting accountsreceivable administracion administration admissions agent alumni amazon analytics app applications apply appointments assistance assistant atlas autounsub beta blog board bonjour booking bookings bookkeeping bounce boxoffice bugs camp catering charter claims classroom_teachers client clientcare clients clientservices clientsupport closing club coaching collections comercial communications community compliance concierge confluence connect contacto contracts copyright core creative crm customer customer_service customerservices customersuccess custserv data dev developers development devops dispatch dropbox ecommerce editor editorial education eng enterprise esupport everyone expenses facebook friends frontdesk funds games github guestservices hallo health hey hiring hola home inbox influencers inquiries inquiry integration intern interns invest investor investorrelations investors investorservices itsupport klantenservice kundeservice leadership leads leasing legal listunsubscribe logistics love maintenance manager market memberservices mentors mgmt onboarding online operator outreach partnerships plans platinum podcast portfolio programs projects purchasing questions receivables reception records registrar registration rent rentals repairs reporting repreply request requests research reservas reservation reservations returns sayhello schedule services software solutions spamproc speakers store studio submissions success talk tech techsupport testing ticker tickets tracking traffic training trips underwriting unsub vip web weborders weddings wholesale work yourfriends art-email ba.custsvcs ba.e-ticket cheques-cadeau cust.serv customer.service customer.support golf.store group-digest group-digests hr-people mailer-daemon nao-responder no-reply proactive.solutions pruvi.customer shopping-express stapollinaris.schoolsec tam-pro vc- wiki.corp".split(
    " ",
  ),
);

export function senderName(
  name: string,
  email: string,
  fullName: boolean,
): string {
  let display = name.trim();
  if (!display || (email && display.toLowerCase() === email.toLowerCase())) {
    display = email.toLowerCase();
  }
  if (
    (isLastCommaFirst(display) || startsWithNameParticle(display)) &&
    !hasNameSuffix(display)
  ) {
    display = swapCommaParts(display);
  }
  if (fullName) return display;
  const username = email.toLowerCase().split("@")[0] ?? "";
  // A role address can be hyphenated ("mailer-daemon", "hr-people"): when a
  // hyphen segment is itself a role word the address is still a role, so the
  // full display name stays intact ("Mail Delivery Subsystem", not "Mail").
  const hyphenatedRole = username
    .split("-")
    .some((segment) => segment.length > 1 && roleNames.has(segment));
  if (
    roleNames.has(username) ||
    hyphenatedRole ||
    startsLikeAutomatedMailbox(username)
  )
    return display;
  const cleaned = stripCourtesy(display);
  const title = findHonorificSpan(cleaned);
  const quoted = findNickname(cleaned);
  if (hasConnectorWord(cleaned) && !quoted && !title) return cleaned;
  const first = quoted ?? title ?? splitNameWords(cleaned)[0] ?? cleaned;
  return isTooShortToGreet(first) ? cleaned : first;
}
