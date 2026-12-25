/**
 * All words, links and contact details of the website live in this one file.
 * To change text: edit the words between the quotes, save, and publish again.
 */

const whatsappNumber = '918331919211'
const emailAddress = 'saisuseelmohan@gmail.com'
const emailSubject = 'Quote for my business'
const firstMessage = 'Hi Sai, I saw your website and I would like a quote.\n\nMy business: \nTown and country: \nWhat I need: '

export const site = {
  name: 'Sai Suseel Mohan',
  place: 'Based in India. Available worldwide.',
  title: 'Websites, AI and custom solutions for any business | Sai Suseel Mohan',
  description:
    'Websites, AI automation and custom solutions for any type of business. Based in India, available worldwide. Open three live websites I built and get a quote.',
  shareImageAlt: 'A small 3D Earth with a pin on India, beside the words: Any business problem. I build the solution.',
}

export const contact = {
  /** The number alone, for the message builder. */
  whatsappBase: `https://wa.me/${whatsappNumber}`,
  whatsapp: `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(firstMessage)}`,
  phoneHref: 'tel:+918331919211',
  phoneText: '+91 83319 19211',
  emailAddress,
  emailSubject,
  emailHref: `mailto:${emailAddress}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(firstMessage)}`,
  emailText: emailAddress,
  linkedin: 'https://www.linkedin.com/in/sai-suseel-mohan-saride',
}

export const words = {
  quote: 'Get a quote on WhatsApp',
  call: 'Call me',
  email: 'Email me',
  linkedin: 'LinkedIn',
}

export const hero = {
  heading: ['Any business problem.', 'I build the solution.'],
  text: 'I’m Sai Suseel Mohan. I build websites, AI automation and custom solutions. Based in India, available worldwide.',
  second: 'See my track record',
  orEmail: 'Or email me',
  globeHint: 'Drag the Earth to spin it',
  /** Every number here can be checked on this page. */
  facts: [
    { number: '3', text: 'live websites you can open now', href: '#work' },
    { number: '6', text: 'working demos to try on this page', href: '#try' },
    { number: '1', text: 'person, from first message to launch', href: '#about' },
  ],
  globeNote: 'The paper plane on the Earth starts in India. Your device’s own clock setting gives a rough guess where to fly first, and nothing is sent anywhere.',
}

export const street = {
  heading: 'Whatever your business, I can help',
  stops: [
    { id: 'clinic', title: 'For a clinic or hospital', text: 'Patients see your opening hours and ask for a visit on WhatsApp.' },
    { id: 'shop', title: 'For a shop', text: 'Customers find you on the map, see what you sell and message you.' },
    { id: 'hotel', title: 'For a hotel, an office or any other business', text: 'Guests see your rooms and ask to book in one message. Another business? Tell me about it.' },
  ],
  door: 'Come in and see my work',
}

export interface Project {
  id: 'hamini' | 'pankaj' | 'sri'
  name: string
  short: string
  /** One or two words for small labels. */
  trade: string
  kind: string
  url: string
  /** What the clinic's own visitors can do there. */
  story: string
  points: string[]
  /** Short labels of real features, checked on the live website on 24 December 2026. */
  tags: string[]
  open: string
  laptopAlt: string
  phoneAlt: string
}

export const projectsIntro = {
  heading: 'A track record you can open',
  text: 'Do not just take my word for it. I designed and built these three live websites for clinics in Eluru, India. Each link opens the real one.',
}

export const projects: Project[] = [
  {
    id: 'hamini',
    name: 'Hamini Neuropsychiatric Care',
    short: 'Hamini',
    trade: 'Psychiatry clinic',
    kind: 'Psychiatry clinic, Eluru, India',
    url: 'https://haminineuropsychiatriccareeluru.com/',
    story: 'Patients check if the clinic is open, read the main sections in Telugu, and ask for an appointment.',
    points: [
      'Main sections switch between English and Telugu with one button',
      'Shows open or closed, using the clinic’s weekly hours in India time',
      'Call and WhatsApp buttons with the message already written',
      'A map, and a breathing guide that counts 4, 7 and 8 seconds',
    ],
    tags: ['Two languages', 'Open or closed', 'WhatsApp', 'Breathing guide'],
    open: 'Open Hamini’s website',
    laptopAlt: 'Hamini website on a laptop: a calm welcome page with an appointment button and a photo of the consulting room.',
    phoneAlt: 'Hamini Neuropsychiatric Care website on a phone',
  },
  {
    id: 'pankaj',
    name: 'Dr. Pankaj’s Homoeo Clinic',
    short: 'Dr. Pankaj’s',
    trade: 'Homeopathy clinic',
    kind: 'Homeopathy clinic, open since 1984, Eluru, India',
    url: 'https://drpankajhomoeo.com/',
    story: 'New patients see how a first visit works, look inside the clinic, and call or get directions.',
    points: [
      'Call, Email and Directions buttons always in reach on a phone',
      'The first visit explained in five steps',
      'Photos of the clinic and its awards',
      'Nine common questions answered',
    ],
    tags: ['First visit in 5 steps', 'Photo gallery', '9 questions', 'Directions'],
    open: 'Open Dr. Pankaj’s website',
    laptopAlt: 'Dr. Pankaj’s website on a laptop: the five steps of a first visit, explained one by one.',
    phoneAlt: 'Dr. Pankaj’s Homoeo Clinic website on a phone',
  },
  {
    id: 'sri',
    name: 'Sri Physiotherapy Clinic',
    short: 'Sri Physio',
    trade: 'Physiotherapy clinic',
    kind: 'Physiotherapy clinic, Eluru, India',
    url: 'https://www.sriphysiotherapyeluru.com/',
    story: 'Patients see the equipment, check the opening hours, and book on WhatsApp.',
    points: [
      'A “Book on WhatsApp” button with the message already written',
      'A short callback form that writes the WhatsApp message for the patient',
      'Eight photos of the equipment and six certificates',
      'Opening hours for each day, a map and seven common questions',
    ],
    tags: ['Book on WhatsApp', 'Callback form', 'Equipment photos', '7 questions'],
    open: 'Open Sri Physio’s website',
    laptopAlt: 'Sri Physiotherapy website on a laptop: eight photos of treatment equipment.',
    phoneAlt: 'Sri Physiotherapy Clinic website on a phone',
  },
]

/** Small working copies of features from the Hamini and Sri Physio websites. They hold no clinic phone number and send nothing. */
export const tryIt = {
  heading: 'Try what I built',
  text: 'The first two are examples for other businesses. The rest are small working copies of features from the Hamini and Sri Physio websites. Nothing you type is saved or sent.',
  from: 'From the',
  hours: {
    project: 'hamini',
    title: 'Is the clinic open?',
    text: 'It follows the clinic’s weekly hours in India time, wherever you are.',
    now: 'Time in India',
    /** Minutes after midnight, Monday to Saturday. Sunday is closed. */
    sessions: [
      { name: 'Morning Session', from: 600, to: 840 },
      { name: 'Evening Session', from: 1020, to: 1200 },
    ],
  },
  language: {
    project: 'hamini',
    title: 'One button, two languages',
    text: 'These are the same words the Hamini website uses.',
    // Copied from the live website. A native reader should check any new Telugu before it is added.
    en: { button: 'తెలుగు', heading: 'Clinic Hours & Location', action: 'Request Appointment' },
    te: { button: 'English', heading: 'సమయాలు & లొకేషన్', action: 'అపాయింట్‌మెంట్ కోసం అభ్యర్థన' },
  },
  callback: {
    project: 'sri',
    title: 'The form writes the message',
    text: 'Type a name and see the WhatsApp message build itself.',
    name: 'Name',
    phone: 'Phone',
    message: 'Message (optional)',
    start: 'Hi, I would like to arrange a callback.',
    send: 'Show the finished message',
    done: 'This is a demo. Nothing was sent.',
  },
  breathing: {
    project: 'hamini',
    title: 'A calm minute',
    text: 'Breathe in for 4 seconds, hold for 7, breathe out for 8.',
    ready: 'Ready',
    in: 'Breathe in…',
    hold: 'Hold…',
    out: 'Breathe out…',
    start: 'Start guided breathing',
    stop: 'Stop',
    safety: 'Stop if you feel dizzy or unwell. This is a general relaxation exercise, not a treatment.',
  },
  /** Shows what AI automation does. Everything is prepared in advance and the label must say so. */
  inbox: {
    label: 'An example. The messages and answers are prepared, no AI runs on this page.',
    title: 'Sort a full inbox',
    text: 'Software reads each new message, puts it in the right list and drafts an answer. You check it before it goes out.',
    button: 'Sort the messages',
    again: 'Start again',
    fresh: 'Five new messages',
    done: 'Sorted: 2 bookings, 1 order, 2 questions',
    draft: 'Draft answer',
    kinds: { booking: 'Booking', order: 'Order', question: 'Question' },
    messages: [
      { kind: 'question', text: 'Are you open on Sunday?', draft: 'Yes, from 10 am to 6 pm. Shall I keep a time for you?' },
      { kind: 'booking', text: 'Do you have a room for 2 on Friday?', draft: 'Yes, one room is free on Friday. How many nights?' },
      { kind: 'order', text: 'Please send 5 kg rice and 1 litre oil', draft: 'Noted: rice 5 kg, oil 1 litre. What is your address?' },
      { kind: 'booking', text: 'A table for 4 at 8 pm please', draft: 'Table for 4 at 8 pm. What name is it for?' },
      { kind: 'question', text: 'Do you deliver to my street?', draft: 'We may. Which street are you on?' },
    ],
  },
  /** Ideas for other trades. The label must stay: these are not clients. */
  example: {
    label: 'An example, not a client',
    title: 'Orders and bookings by message',
    text: 'Pick a business, then tap what the customer wants. The message writes itself.',
    kind: 'Business',
    wants: 'The customer wants',
    customer: 'The customer sends',
    owner: 'You see',
    kinds: [
      { id: 'shop', name: 'Shop', start: 'Hi, I would like to place an order.', row: 'New order', items: ['Rice, 5 kg', 'Cooking oil, 1 litre', 'Tea powder', 'Home delivery'] },
      { id: 'hotel', name: 'Hotel', start: 'Hi, I would like to ask about a room.', row: 'Room request', items: ['2 guests', '3 nights', 'Breakfast', 'Late arrival'] },
      { id: 'restaurant', name: 'Restaurant', start: 'Hi, I would like to book a table.', row: 'Table booking', items: ['4 people', 'Tonight at 8', 'Outside table', 'High chair'] },
      { id: 'office', name: 'Office', start: 'Hi, I need help from your team.', row: 'Support request', items: ['A price list', 'A visit', 'A repair', 'A call back today'] },
    ],
  },
} as const

export const servicesIntro = {
  heading: 'What I can do for you',
  text: 'Tell me what slows you down. Choose one service, or ask me to handle everything.',
  example: 'For example',
}

/** `example: true` means the points are ideas, not past work. The page then says "For example" above them. */
export const services = [
  {
    id: 'website',
    title: 'Websites',
    text: 'A clear website that is easy to read on any phone or laptop.',
    points: ['Your services, opening hours, photos and map in one place', 'Made for phones first, then for laptops', 'A second language for the main sections, if you need it'],
    example: false,
  },
  {
    id: 'booking',
    title: 'WhatsApp booking',
    text: 'One tap opens WhatsApp with the message already written.',
    points: ['Messages go to your own WhatsApp number', 'A short form can write the message for your customer', 'Works for visits, orders and questions'],
    example: false,
  },
  {
    id: 'maps',
    title: 'Google Maps setup',
    text: 'Help people nearby find you, with the right details.',
    points: ['Your name, address, opening hours and photos on Google Maps', 'A map and a directions button on your website', 'Page titles that say what you do and where you are'],
    example: false,
  },
  {
    id: 'upkeep',
    title: 'Hosting and upkeep',
    text: 'I put your website online and look after it.',
    points: ['New hours, a new photo or a new service: just message me', 'I make the change for you', 'You always deal with me'],
    example: false,
  },
  {
    id: 'ai',
    title: 'AI automation',
    text: 'Software does the work you repeat every day.',
    points: ['Sort new messages by what people ask for', 'Prepare draft replies that you check before sending', 'Put messages from your website into one list'],
    example: true,
  },
  {
    id: 'custom',
    title: 'Custom business solutions',
    text: 'Need something different? Tell me the problem and I will plan a solution with you.',
    points: ['An order or request form made for the way you work', 'Live information on your page, like an open or closed sign', 'A small tool that only your team uses'],
    example: true,
  },
] as const

export const steps = {
  heading: 'From one message to a working solution',
  you: 'You',
  me: 'Me',
  list: [
    {
      title: 'Message me',
      text: 'Tell me about your business and the problem you want solved.',
      you: 'Tell me your business name, your town and what is not working well.',
      me: 'I ask a few questions and send you a quote.',
    },
    {
      title: 'See a design',
      text: 'You see what you will get before I build it.',
      you: 'Tell me what you like and what to change.',
      me: 'I show you the design on your own screen first.',
    },
    {
      title: 'I build and launch',
      text: 'I build your website or tool and put it to work.',
      you: 'Send me what it needs, like photos, opening hours and contact details.',
      me: 'I connect the buttons, forms and messages you need, then launch.',
    },
    {
      title: 'I look after it',
      text: 'Your website or tool stays up to date.',
      you: 'Message me when something changes.',
      me: 'I update it and keep it running.',
    },
  ],
}

export const about = {
  heading: 'You work with one person: me.',
  intro: 'I’m Sai, based in India. The person you message is the person who plans your project, builds it and answers you later.',
  text: 'Earlier, I built AI and data systems at Reliance Retail (JioMart) and Aukera Jewellery.',
  photoAlt: 'Sai Suseel Mohan',
  far: {
    heading: 'Far away? It works the same way.',
    points: ['We talk on WhatsApp or by email.', 'I share the design online, so you can check it from home.', 'The launch and every later change happen online too.'],
  },
  clock: 'Time in India now',
}

export const questions = {
  heading: 'Questions people ask first',
  more: {
    heading: 'Is your question not here?',
    text: 'Send it to me. I read every message and answer you myself.',
    message: 'Hi Sai, I have a question: ',
    whatsapp: 'Ask on WhatsApp',
    email: 'Ask by email',
  },
  list: [
    { q: 'How much does a website cost?', a: 'It depends on what you need: how many pages, one language or two, a booking form, AI automation, and whether your photos are ready. Tell me these and I will send you a quote.', ask: 'Ask me about the cost' },
    { q: 'How long does it take?', a: 'It depends on the number of pages, the extra features, and how soon I get your photos and details. Tell me about your project and I will give you an honest answer.', ask: 'Ask me about the time' },
    { q: 'I am not in India. Can we work together?', a: 'Yes. Everything can be done online, from the first message to the launch.' },
    { q: 'What if I do not use WhatsApp?', a: 'Email me instead. Your website does not need WhatsApp either: Dr. Pankaj’s website uses Call, Email and Directions buttons.' },
    { q: 'What do I need to give you?', a: 'Your business name, address, opening hours, phone number, a list of services and some photos.' },
    { q: 'Can my website have two languages?', a: 'Yes. On the Hamini website, the main sections switch between English and Telugu.' },
    { q: 'Will my business be first on Google?', a: 'Nobody can honestly promise that. I set up your Google Maps details and your pages so that people can find the right information.' },
    { q: 'My business is not a clinic. Can you help?', a: 'Yes. I work with any type of business. The three websites shown here are for clinics, and I plan each new solution around your own business and your problem.' },
  ],
}

export const contactSection = {
  heading: 'What problem can I solve for you?',
  text: 'Send one message and we can start. I can meet you in person near Eluru, India, or work with you online from anywhere.',
  turnCard: 'Turn the card for contact buttons',
  builder: {
    heading: 'Write your message in three taps',
    kind: 'I have a',
    kinds: ['clinic or hospital', 'shop', 'restaurant or hotel', 'school or institute', 'company or office', 'different business'],
    need: 'I need',
    needs: ['a website', 'WhatsApp booking', 'Google Maps setup', 'website upkeep', 'AI automation', 'a custom solution'],
    where: 'I am in',
    whereHint: 'Your town and country (optional)',
    preview: 'Your message',
    start: 'Hi Sai, I saw your website and I would like a quote.',
    whatsapp: 'Open in WhatsApp',
    email: 'Open in email',
    note: 'You can read it and change it before you send it. This page saves nothing.',
  },
}
