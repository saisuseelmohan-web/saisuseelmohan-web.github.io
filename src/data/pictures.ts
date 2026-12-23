import type { ImageMetadata } from 'astro'
import haminiLaptop from '../assets/clinics/hamini-laptop.webp'
import pankajLaptop from '../assets/clinics/pankaj-laptop.webp'
import sriLaptop from '../assets/clinics/sri-laptop.webp'
import haminiPhone from '../assets/clinics/hamini-phone.webp'
import pankajPhone from '../assets/clinics/pankaj-phone.webp'
import sriPhone from '../assets/clinics/sri-phone.webp'
import type { Project } from './site'

type Pictures = Record<Project['id'], ImageMetadata>

/** Real pictures of the three live clinic websites, taken on 24 December 2026. */
export const laptops: Pictures = { hamini: haminiLaptop, pankaj: pankajLaptop, sri: sriLaptop }
export const phones: Pictures = { hamini: haminiPhone, pankaj: pankajPhone, sri: sriPhone }
