/**
 * All words, links and contact details of the website live in this one file.
 * To change text: edit the words between the quotes, save, and publish again.
 */

const whatsappNumber = '918331919211'
const whatsappMessage = 'Hi Sai, I saw your website. I would like a quote for a website.'

export const site = {
  name: 'Sai Suseel Mohan',
  place: 'Eluru, Andhra Pradesh, India',
  title: 'Sai Suseel Mohan | Websites for clinics, hospitals and local businesses',
  description:
    'I build websites for clinics, hospitals and local businesses. See three live clinic websites from Eluru and get a quote on WhatsApp. Available nearby in person and worldwide remotely.',
  shareImageAlt: 'A flame burning in a brass lamp beside the words: I build websites for clinics, hospitals and local businesses.',
}

export const contact = {
  whatsapp: `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(whatsappMessage)}`,
  phoneHref: 'tel:+918331919211',
  phoneText: '+91-8331919211',
  emailHref: 'mailto:saisuseelmohan@gmail.com',
  emailText: 'saisuseelmohan@gmail.com',
  linkedin: 'https://www.linkedin.com/in/sai-suseel-mohan-saride',
}

export const words = {
  quote: 'Get a quote on WhatsApp',
  call: 'Call me',
  email: 'Email me',
  linkedin: 'LinkedIn',
}

export const hero = {
  heading: 'I build websites for clinics, hospitals and local businesses.',
  text: 'I’m Sai Suseel Mohan, based in Eluru. These three clinic websites are my work, and all three are live today.',
  second: 'See my work',
}

export const street = {
  heading: 'Your place, open online',
  stops: [
    { id: 'clinic', title: 'For a clinic', text: 'Patients see your timings and book a visit.' },
    { id: 'shop', title: 'For a shop', text: 'Customers find you on the map.' },
    { id: 'hospital', title: 'For a hospital', text: 'Families reach the right desk in one tap.' },
  ],
}

export interface Project {
  id: 'hamini' | 'pankaj' | 'sri'
  name: string
  short: string
  kind: string
  url: string
  points: string[]
  laptopAlt: string
  phoneAlt: string
}

export const projectsIntro = {
  heading: 'Three clinics. Three live websites.',
  text: 'All in Eluru, all designed and built by me. Open any of them and look around.',
}

export const projects: Project[] = [
  {
    id: 'hamini',
    name: 'Hamini Neuropsychiatric Care',
    short: 'Hamini',
    kind: 'Psychiatry clinic in Eluru',
    url: 'https://haminineuropsychiatriccareeluru.com/',
    points: [
      'Reads in English and Telugu',
      'Shows whether the clinic is open right now',
      'Appointment requests by call or WhatsApp',
      'A map, and a guided breathing exercise',
    ],
    laptopAlt: 'Hamini Neuropsychiatric Care website on a laptop',
    phoneAlt: 'Hamini Neuropsychiatric Care website on a phone',
  },
  {
    id: 'pankaj',
    name: 'Dr. Pankaj’s Homoeo Clinic',
    short: 'Dr. Pankaj’s',
    kind: 'Homoeopathy clinic in Eluru since 1984',
    url: 'https://drpankajhomoeo.com/',
    points: [
      'One tap to call the clinic',
      'Map and directions to the door',
      'Shows new patients how a first visit goes',
      'Gallery, awards and common questions',
    ],
    laptopAlt: 'Dr. Pankaj’s Homoeo Clinic website on a laptop',
    phoneAlt: 'Dr. Pankaj’s Homoeo Clinic website on a phone',
  },
  {
    id: 'sri',
    name: 'Sri Physiotherapy Clinic',
    short: 'Sri Physio',
    kind: 'Physiotherapy clinic in Eluru',
    url: 'https://www.sriphysiotherapyeluru.com/',
    points: [
      'Booking on WhatsApp',
      'A callback form for people who prefer a call',
      'Equipment gallery and certifications',
      'Timings, map and common questions',
    ],
    laptopAlt: 'Sri Physiotherapy Clinic website on a laptop',
    phoneAlt: 'Sri Physiotherapy Clinic website on a phone',
  },
]

export const servicesIntro = {
  heading: 'What I can do for you',
  text: 'Take one, or let me handle all of it.',
}

export const services = [
  { id: 'website', title: 'Clinic and business websites', text: 'A clear website that is easy to read and use on any phone.' },
  { id: 'booking', title: 'WhatsApp booking', text: 'People ask for a visit or an order in one tap, on the app they already use.' },
  { id: 'maps', title: 'Google Maps and local search', text: 'Your place set up with the right name, timings, photos and directions.' },
  { id: 'upkeep', title: 'Hosting and upkeep', text: 'I keep the website running and change things when you ask.' },
  { id: 'ai', title: 'AI automation', text: 'Repeated work, like sorting enquiries, done by software.' },
  { id: 'custom', title: 'Custom business solutions', text: 'Something only your business needs. Tell me and I will plan it with you.' },
] as const

export const steps = {
  heading: 'From one message to a live website',
  list: [
    { title: 'Message me', text: 'Tell me about your clinic or business on WhatsApp.' },
    { title: 'See a design', text: 'I show you how your website will look before I build it.' },
    { title: 'I build and launch', text: 'I build it, connect everything and put it online.' },
    { title: 'I look after it', text: 'I keep it running and update it when your details change.' },
  ],
}

export const about = {
  heading: 'I design it, build it and look after it myself.',
  text: 'Earlier, I built AI and data systems at Reliance Retail (JioMart) and Aukera Jewellery.',
}

export const contactSection = {
  heading: 'Tell me about your place.',
  text: 'One WhatsApp message is enough to start. I’m available nearby in person and worldwide remotely.',
  turnCard: 'Turn the card',
}
