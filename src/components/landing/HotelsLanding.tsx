'use client';
import Link from 'next/link';
import Icon from '@/components/Icon';
import AudienceSwitch from '@/components/AudienceSwitch';
import HotelLeadForm from '@/components/landing/HotelLeadForm';
import ScrollReveal from '@/components/landing/ScrollReveal';
import LangToggle from '@/components/landing/LangToggle';
import PhoneScreens from '@/components/landing/PhoneScreens';
import { useStoredLang } from '@/lib/hotel';
import { SUPPORT_EMAIL, SUPPORT_WHATSAPP_LABEL, SUPPORT_WHATSAPP_URL } from '@/lib/contact';

/** Landing page OUTAM Hôtels (/hotels), en français ou en anglais au choix du visiteur. */
export default function HotelsLanding() {
  // Même clé que l'inscription hôtel : la langue choisie ici suit le visiteur dans son espace.
  const [lang, setLang] = useStoredLang('outam_hotel_lang', 'fr');
  const L = (fr: string, en: string) => (lang === 'en' ? en : fr);

  const PAINS = [
    { t: L('Le téléphone sonne sans arrêt', 'The phone never stops ringing'), d: L('Chaque demande de serviettes ou de taxi interrompt l’accueil des clients.', 'Every request for towels or a taxi interrupts the guests at the desk.') },
    { t: L('Des demandes oubliées', 'Forgotten requests'), d: L('Notées sur un bout de papier, transmises à l’oral, elles se perdent entre deux équipes.', 'Written on scraps of paper, passed on by word of mouth, they get lost between shifts.') },
    { t: L('Des numéros qui partent', 'Numbers that walk out the door'), d: L('Le WhatsApp du réceptionniste part avec lui, et l’historique aussi.', 'The receptionist’s WhatsApp leaves with them, and so does the history.') },
    { t: L('Aucun chiffre', 'No figures'), d: L('Impossible de savoir combien de temps vos clients attendent, ni s’ils sont satisfaits.', 'No way to know how long guests wait, or whether they are satisfied.') },
  ];

  const STEPS = [
    { t: L('Le client scanne le QR code', 'The guest scans the QR code'), d: L('Il fait sa demande ou commande, puis confirme avec son numéro de chambre.', 'They make a request or an order, then confirm with their room number.') },
    { t: L('Vous répondez dans OUTAM', 'You reply in OUTAM'), d: L('Une alerte arrive. Vous prenez en charge, répondez ou refusez avec un motif.', 'An alert comes in. You take it on, reply, or decline with a reason.') },
    { t: L('Le client note le service', 'The guest rates the service'), d: L('Dès que la demande est terminée, il donne une note. Vous voyez ce qui marche.', 'As soon as the request is done, they leave a rating. You see what works.') },
  ];

  const FEATURES = [
    { icon: 'book', t: L('Livret d’accueil digital', 'Digital welcome guide'), d: L('Wifi, horaires, règles, numéros utiles et activités, toujours à jour.', 'Wi-Fi, opening hours, house rules, useful numbers and activities, always up to date.') },
    { icon: 'bell', t: L('Demandes avec statuts', 'Requests with statuses'), d: L('Envoyée, prise en charge, terminée ou refusée. Le client voit votre réponse sur sa page.', 'Sent, in progress, done or declined. The guest sees your reply on their page.') },
    { icon: 'cart', t: L('Room service et services', 'Room service and extras'), d: L('Carte, blanchisserie, excursions, transferts aéroport, avec les prix en FCFA.', 'Menu, laundry, excursions, airport transfers, priced in FCFA.') },
    { icon: 'pen', t: L('Accord signé pour les services payants', 'Signed consent for paid services'), d: L('Pour les services que vous choisissez, le client signe avec son nom et un paraphe sur son écran.', 'For the services you choose, the guest signs with their name and initials on screen.') },
    { icon: 'star', t: L('Avis après chaque demande', 'A rating after each request'), d: L('Une note pour chaque service rendu, pas seulement en fin de séjour.', 'A rating for every service, not just at the end of the stay.') },
    { icon: 'chart', t: L('Statistiques', 'Statistics'), d: L('Délais de réponse, demandes par type et par chambre, ventes, notes moyennes.', 'Response times, requests by type and by room, sales, average ratings.'), dark: true },
  ];

  const PLANS = [
    { name: 'Essentiel', rooms: L('Jusqu’à 15 chambres', 'Up to 15 rooms'), price: '25 000', dark: false },
    { name: 'Standard', rooms: L('De 16 à 40 chambres', '16 to 40 rooms'), price: '60 000', dark: true },
  ];

  const FAQ = [
    { q: L('Mes clients doivent-ils installer une application ?', 'Do my guests need to install an app?'), a: L('Non. Ils scannent le QR code et la page s’ouvre dans leur navigateur, en français ou en anglais.', 'No. They scan the QR code and the page opens in their browser, in French or English.') },
    { q: L('Comment le client reçoit-il ma réponse ?', 'How does the guest get my reply?'), a: L('Sur la page de sa chambre, qui se met à jour toute seule. Après l’envoi, on l’invite à revenir voir le statut de sa demande.', 'On their room page, which updates by itself. After sending, they are invited to come back and check the status of their request.') },
    { q: L('Qui gère OUTAM dans l’hôtel ?', 'Who runs OUTAM at the hotel?'), a: L('Une seule personne : le gérant ou le chef de réception. Un seul compte, que la réception utilise à tour de rôle. Quand quelqu’un part, vous changez le mot de passe et ses appareils sont déconnectés.', 'One person: the manager or head receptionist. One account, shared by reception in turn. When someone leaves, change the password and their devices are logged out.') },
    { q: L('Combien de temps pour l’installer ?', 'How long does setup take?'), a: L('Vous faites tout seul, en suivant les étapes : compte, chambres, livret, carte. Puis vous imprimez les QR codes en PDF.', 'You do it yourself, step by step: account, rooms, guide, menu. Then you print the QR codes as a PDF.') },
    { q: L('OUTAM remplace-t-il mon logiciel de réservation ?', 'Does OUTAM replace my booking software?'), a: L('Non. OUTAM s’occupe du séjour du client. Réservations et facturation restent dans vos outils.', 'No. OUTAM handles the guest’s stay. Bookings and billing stay in your own tools.') },
    { q: L('Mon hôtel a un restaurant ouvert au public', 'My hotel has a restaurant open to the public'), a: L('Il prend aussi l’offre OUTAM restaurant : un menu QR sur les tables pour vos clients extérieurs.', 'It can also use the OUTAM restaurant offer: a QR menu on the tables for outside diners.') },
  ];

  const SCREENS = [
    { src: `/apercus/hotel-client-commander-${lang}.webp`, t: L('Le client commande', 'The guest orders'), d: L('Il scanne le QR code de sa chambre : demandes, plats, boissons et services, en français ou en anglais.', 'They scan their room’s QR code: requests, food, drinks and services, in French or English.'), alt: L('Page client d’un hôtel sur un iPhone : plats et boissons à commander depuis la chambre', 'A hotel’s guest page on an iPhone: food and drinks to order from the room') },
    { src: `/apercus/hotel-demandes-${lang}.webp`, t: L('Vous suivez les demandes', 'You follow the requests'), d: L('Chaque demande arrive en direct avec la chambre. En attente, en cours, clôturée : rien ne se perd.', 'Each request arrives live with the room number. Waiting, in progress, closed: nothing gets lost.'), alt: L('Tableau de bord OUTAM Hôtels : les demandes des clients par chambre', 'OUTAM Hotels dashboard: guest requests by room') },
    { src: `/apercus/hotel-carte-${lang}.webp`, t: L('Vous gérez vos services', 'You manage your services'), d: L('Demandes gratuites, nourriture, boissons, services payants : vous activez ce que vous proposez.', 'Free requests, food, drinks, paid services: you switch on what you offer.'), alt: L('Tableau de bord OUTAM Hôtels : la carte et les services de l’hôtel', 'OUTAM Hotels dashboard: the hotel’s menu and services') },
  ];

  const signup = '/hotel/inscription';

  return (
    <div className="bg-[#FAF9F6] text-ink-900 overflow-x-clip" lang={lang}>
      <header className="sticky top-0 z-50 bg-ink-950/90 backdrop-blur-md border-b border-white/5">
        <div className="max-w-6xl mx-auto px-4 sm:px-5 h-16 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Link href="/hotels" aria-label={L('OUTAM Hôtels, accueil', 'OUTAM Hotels, home')} className="flex items-center gap-2.5 flex-shrink-0">
              <img src="/icon.png" alt="" className="w-8 h-8 sm:w-9 sm:h-9 object-contain" />
              <span className="hidden sm:inline font-display font-extrabold tracking-[0.22em] text-[15px] text-white">OUT<span className="text-gold-400">AM</span></span>
            </Link>
            <AudienceSwitch current="hotel" lang={lang} />
          </div>
          <nav className="hidden lg:flex items-center gap-7 text-sm text-white/60">
            <a href="#fonctions" className="hover:text-white">{L('Fonctions', 'Features')}</a>
            <a href="#prix" className="hover:text-white">{L('Prix', 'Pricing')}</a>
            <a href="#faq" className="hover:text-white">{L('Questions', 'FAQ')}</a>
          </nav>
          <div className="flex items-center gap-0.5 sm:gap-2 flex-shrink-0">
            <LangToggle lang={lang} onChange={setLang} />
            <Link href="/hotel/connexion" className="text-sm text-white/80 hover:text-white px-1.5 sm:px-3 py-2">{L('Connexion', 'Log in')}</Link>
            <Link href={signup} className="hidden sm:inline-flex btn-gold !py-2.5">{L('Créer mon compte', 'Create my account')}</Link>
          </div>
        </div>
      </header>

      {/* Héros */}
      <section className="relative bg-ink-950 text-white overflow-hidden">
        <div aria-hidden className="absolute -right-40 top-10 w-[560px] h-[560px] rounded-full border border-gold-400/10" />
        <div className="relative max-w-6xl mx-auto px-5 pt-12 pb-16 lg:pt-20 lg:pb-24 grid lg:grid-cols-[1.2fr_1fr] gap-12 items-center">
          <div className="animate-fade-up">
            <p className="inline-flex items-center gap-2 text-[13px] text-gold-300 bg-gold-400/10 border border-gold-400/20 rounded-full px-3 py-1.5">
              <Icon name="mapPin" size={14} />{L('Hôtels, auberges, résidences et campements', 'Hotels, guesthouses, residences and lodges')}
            </p>
            <h1 className="font-display font-extrabold text-[2.4rem] leading-[1.06] sm:text-6xl tracking-[-0.02em] mt-6">
              {L('Vos clients demandent, vous répondez. ', 'Your guests ask, you reply. ')}<span className="text-gold-400">{L('Sans téléphone qui sonne.', 'No ringing phone.')}</span>
            </h1>
            <p className="text-white/65 text-lg leading-relaxed mt-6 max-w-[34rem]">
              {L('Un QR code dans chaque chambre. Vos clients font leurs demandes, commandent le room service et notent votre service. Vous suivez tout depuis un seul tableau de bord.',
                'A QR code in every room. Guests make requests, order room service and rate your service. You follow everything from a single dashboard.')}
            </p>
            <div className="flex flex-col sm:flex-row gap-3 mt-8">
              <Link href={signup} className="btn-gold !text-base !py-4 !px-7 !rounded-2xl">{L('Essayer gratuitement 1 an', 'Try it free for 1 year')}</Link>
              <a href="#fonctions" className="inline-flex items-center justify-center rounded-2xl border border-white/15 text-white font-semibold px-7 py-4 text-base hover:bg-white/5">{L('Voir les fonctions', 'See the features')}</a>
            </div>
            <p className="text-sm text-white/40 mt-5">{L('Sans application à installer · Sans WhatsApp personnel · Français et anglais', 'No app to install · No personal WhatsApp · French and English')}</p>
          </div>

          <div className="flex justify-center animate-pop-in">
            <img src={`/apercus/hotel-client-suivi-${lang}.webp`} width={600} height={1230} fetchPriority="high" decoding="async"
              alt={L('Page client d’un hôtel sur un iPhone : le suivi des demandes et la réponse de la réception', 'A hotel’s guest page on an iPhone: request tracking and the reception’s reply')}
              className="block w-[250px] sm:w-[290px] lg:w-[310px] h-auto drop-shadow-[0_40px_60px_rgba(0,0,0,0.75)]" />
          </div>
        </div>
      </section>

      {/* Problèmes */}
      <section data-reveal className="max-w-6xl mx-auto px-5 pt-20 lg:pt-28 pb-10">
        <h2 className="font-display font-extrabold text-3xl sm:text-[2.4rem] leading-[1.12] max-w-2xl">{L('Ce qui fatigue votre réception aujourd’hui', 'What wears out your front desk today')}</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-10">
          {PAINS.map(p => (
            <div key={p.t} data-reveal-item className="card-lift bg-white border border-ink-100 rounded-2xl p-6 hover:border-ink-300">
              <h3 className="font-display font-bold text-lg">{p.t}</h3>
              <p className="text-ink-500 leading-relaxed mt-2">{p.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Comment ça marche */}
      <section data-reveal className="max-w-6xl mx-auto px-5 py-10">
        <h2 className="font-display font-extrabold text-3xl sm:text-[2.4rem]">{L('Comment ça marche', 'How it works')}</h2>
        <ol className="grid md:grid-cols-3 gap-8 mt-10">
          {STEPS.map((s, i) => (
            <li key={s.t} data-reveal-item>
              <span className="w-12 h-12 rounded-full bg-ink-950 text-gold-400 flex items-center justify-center font-display font-extrabold text-xl">{i + 1}</span>
              <h3 className="font-display font-bold text-xl mt-4">{s.t}</h3>
              <p className="text-ink-500 leading-relaxed mt-2">{s.d}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Aperçus sur iPhone */}
      <div className="mt-10">
        <PhoneScreens id="apercus" screens={SCREENS}
          title={L('OUTAM Hôtels, sur un vrai téléphone.', 'OUTAM Hotels, on a real phone.')}
          sub={L('La page du client dans sa chambre, et votre tableau de bord pour répondre et gérer vos services.', 'The guest’s page in their room, and your dashboard to reply and manage your services.')} />
      </div>

      {/* Fonctions */}
      <section id="fonctions" data-reveal className="max-w-6xl mx-auto px-5 py-10 scroll-mt-16">
        <h2 className="font-display font-extrabold text-3xl sm:text-[2.4rem]">{L('Tout ce dont votre réception a besoin', 'Everything your front desk needs')}</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-10">
          {FEATURES.map(f => (
            <div key={f.t} data-reveal-item className={'card-lift rounded-2xl p-7 ' + (f.dark ? 'bg-ink-950 text-white' : 'bg-white border border-ink-100 hover:border-ink-300')}>
              <span className={'card-lift-icon w-10 h-10 rounded-xl flex items-center justify-center ' + (f.dark ? 'bg-gold-400 text-ink-950' : 'bg-ink-950 text-gold-400')}><Icon name={f.icon} size={19} /></span>
              <h3 className={'font-display font-bold text-lg mt-4 ' + (f.dark ? 'text-gold-400' : '')}>{f.t}</h3>
              <p className={'leading-relaxed mt-2 ' + (f.dark ? 'text-white/70' : 'text-ink-500')}>{f.d}</p>
            </div>
          ))}
        </div>
        <p className="text-[17px] leading-relaxed max-w-3xl mt-8"><b>{L('OUTAM ne remplace rien.', 'OUTAM replaces nothing.')}</b> {L('Il s’ajoute à vos outils actuels : vos réservations et votre facturation restent où elles sont. Une seule personne le gère, le gérant ou le chef de réception.', 'It works alongside your current tools: bookings and billing stay where they are. One person runs it, the manager or head receptionist.')}</p>
      </section>

      {/* Prix */}
      <section id="prix" data-reveal className="max-w-6xl mx-auto px-5 py-20 lg:py-24 scroll-mt-16">
        <h2 className="font-display font-extrabold text-3xl sm:text-[2.4rem]">{L('Un prix simple, selon votre taille', 'Simple pricing, based on your size')}</h2>
        <p className="text-ink-500 text-lg mt-3">{L('Abonnement annuel, première année gratuite. Toutes les formules incluent toutes les fonctions.', 'Annual subscription, first year free. Every plan includes every feature.')}</p>
        <div className="grid md:grid-cols-3 gap-4 mt-10">
          {PLANS.map(p => (
            <div key={p.name} data-reveal-item className={'card-lift rounded-3xl p-8 flex flex-col gap-3 ' + (p.dark ? 'bg-ink-950 text-white' : 'bg-white border border-ink-100 hover:border-ink-300')}>
              <h3 className={'font-display font-bold text-xl ' + (p.dark ? 'text-gold-400' : '')}>{p.name}</h3>
              <p className={p.dark ? 'text-white/60' : 'text-ink-500'}>{p.rooms}</p>
              <p className="font-display font-extrabold text-4xl">{p.price} <span className="text-base font-semibold">FCFA / {L('an', 'year')}</span></p>
              <Link href={signup} className={(p.dark ? 'btn-gold hover:!bg-white' : 'btn-ghost border !border-ink-900 hover:!bg-ink-950 hover:!text-white') + ' !rounded-full !py-3.5 mt-auto justify-center'}>{L('Commencer l’essai', 'Start the trial')}</Link>
            </div>
          ))}
          <div data-reveal-item className="card-lift rounded-3xl p-8 flex flex-col gap-3 bg-white border border-ink-100 hover:border-ink-300">
            <h3 className="font-display font-bold text-xl">{L('Grand hôtel', 'Large hotel')}</h3>
            <p className="text-ink-500">{L('Plus de 40 chambres', 'More than 40 rooms')}</p>
            <p className="font-display font-extrabold text-4xl">{L('Sur devis', 'On quote')}</p>
            <a href="#contact" className="btn-ghost border !border-ink-900 hover:!bg-gold-400 hover:!border-gold-400 hover:!text-ink-950 !rounded-full !py-3.5 mt-auto justify-center">{L('Nous contacter', 'Contact us')}</a>
          </div>
        </div>
      </section>

      {/* Contact */}
      <section id="contact" data-reveal className="max-w-6xl mx-auto px-5 pb-20 scroll-mt-16">
        <div className="max-w-5xl mx-auto rounded-3xl bg-gold-400 text-ink-950 p-6 sm:p-10 grid lg:grid-cols-[1fr_1.1fr] gap-7 lg:gap-12 items-start">
          <div>
            <h2 className="font-display font-extrabold text-2xl sm:text-3xl">{L('Vous préférez qu’on vous appelle ?', 'Would you rather we call you?')}</h2>
            <p className="mt-3 text-ink-800 leading-relaxed">{L('Laissez vos coordonnées : nous vous présentons OUTAM Hôtels et vous aidons à démarrer. Pour plus de 40 chambres, nous préparons votre devis.', 'Leave your details: we will present OUTAM Hotels and help you get started. For more than 40 rooms, we will prepare your quote.')}</p>
            <div className="mt-5 space-y-2 text-ink-900 font-semibold">
              <p className="text-sm font-normal text-ink-800">{L('Ou écrivez-nous directement :', 'Or write to us directly:')}</p>
              <a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 underline underline-offset-2"><Icon name="message" size={17} />WhatsApp {SUPPORT_WHATSAPP_LABEL}</a>
              <a href={'mailto:' + SUPPORT_EMAIL} className="flex items-center gap-2 underline underline-offset-2 break-all"><Icon name="mail" size={17} />{SUPPORT_EMAIL}</a>
            </div>
          </div>
          <HotelLeadForm lang={lang} />
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="bg-white border-y border-ink-100 scroll-mt-16">
        <div data-reveal className="max-w-3xl mx-auto px-5 py-20 lg:py-24">
          <h2 className="font-display font-extrabold text-3xl sm:text-[2.4rem] md:text-center">{L('Questions fréquentes', 'Frequently asked questions')}</h2>
          <div className="mt-10 border-t border-ink-200">
            {FAQ.map(f => (
              <details key={f.q} data-reveal-item className="group border-b border-ink-200">
                <summary className="flex items-center justify-between gap-4 py-5 cursor-pointer list-none [&::-webkit-details-marker]:hidden font-semibold text-[17px]">
                  {f.q}
                  <span className="w-8 h-8 rounded-full border border-ink-200 flex items-center justify-center flex-shrink-0 transition-transform group-open:rotate-45"><Icon name="plus" size={16} /></span>
                </summary>
                <p className="text-ink-500 leading-relaxed pb-6 -mt-1 pr-12">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Appel final */}
      <section className="bg-ink-950 text-white">
        <div data-reveal className="max-w-4xl mx-auto px-5 py-20 lg:py-28 text-center">
          <img src="/icon.png" alt="" className="w-16 h-16 mx-auto object-contain" />
          <h2 className="font-display font-extrabold text-3xl sm:text-5xl leading-[1.1] mt-6">{L('Votre réception mérite mieux qu’un téléphone qui sonne.', 'Your front desk deserves better than a ringing phone.')}</h2>
          <p className="text-white/55 text-lg mt-5">{L('Créez votre compte hôtel et testez OUTAM gratuitement pendant un an.', 'Create your hotel account and try OUTAM free for one year.')}</p>
          <Link href={signup} className="btn-gold !text-base !py-4 !px-8 !rounded-2xl mt-9 inline-flex">{L('Créer mon compte hôtel', 'Create my hotel account')}</Link>
        </div>
        <footer className="border-t border-white/10">
          <div className="max-w-6xl mx-auto px-5 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-white/40">
            <Link href="/" className="hover:text-white">{L('OUTAM pour les restaurants', 'OUTAM for restaurants')}</Link>
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
              <Link href="/hotel/connexion" className="hover:text-white">{L('Connexion', 'Log in')}</Link>
              <a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="hover:text-white inline-flex items-center gap-1.5"><Icon name="message" size={15} />WhatsApp {SUPPORT_WHATSAPP_LABEL}</a>
              <a href={'mailto:' + SUPPORT_EMAIL} className="hover:text-white inline-flex items-center gap-1.5"><Icon name="mail" size={15} />{SUPPORT_EMAIL}</a>
              <span>Dakar, {new Date().getFullYear()}</span>
            </div>
          </div>
        </footer>
      </section>
      <ScrollReveal watch={lang} />
    </div>
  );
}
