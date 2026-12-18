import React, { lazy, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, HandHeart, Church, Bot, Disc3, Plane, Coffee, Podcast, Footprints } from 'lucide-react';
import Header from '@/components/portfolio/Header';
import PhotoGallery from '@/components/portfolio/PhotoGallery';
import LeadershipMap from '@/components/portfolio/LeadershipMap';
import IdCard from '@/components/portfolio/IdCard';
import { useScrollSnap } from '@/hooks/useScrollSnap';
import { RACES } from '@/data/races';
import { EspressoMachineIcon, GrinderIcon, TamperIcon } from '@/components/portfolio/CoffeeGearIcons';

// Only downloaded once someone starts the game from the coffee spot on the map.
const LatteGame = lazy(() => import('@/components/portfolio/LatteGame'));

// Roles from the CV, shown as pins. `photos` (in /public) fill the pin and detail card;
// without photos the card shows `Icon`. `scene` places the role in the Beyond the Lab landscape.
const leadership = [
  {
    title: 'UW Chinese Christian Fellowship',
    short: 'UW Chinese Christian Fellowship',
    scene: 'fellowship',
    Icon: HandHeart,
    logo: '/uwccf.jpg',
    gradient: 'from-zinc-500 to-zinc-900',
    tilt: -6,
    photos: ['/gallery/ccf-retreat-group.jpg', '/gallery/ccf-costco-team.jpg', '/gallery/ccf-exec-team.jpg'],
    role: 'External Coordinator, Chair, Vice Chair',
    dates: '2024 - Present',
    description:
      // Mission and vision from uwccf.com/About.
      'The Chinese Christian Fellowship at the University of Waterloo exists to proclaim the Gospel and be a witness for Jesus Christ to the campus. Its vision is that the love of Christ would be visible and change the lives of all on our campus. We gather on Friday nights and throughout the week in various ministries.',
    highlights: [
      {
        heading: 'Positions',
        items: [
          { text: 'External Coordinator, Fall 2026 and Winter 2027' },
          { text: 'Chair, Winter 2025' },
          { text: 'Vice Chair, Spring 2024' },
        ],
      },
      {
        // Logos from each fellowship's site (MIT ACF, RUF); ACF has none, so the CMU and Pitt seals.
        heading: 'Fellowships visited',
        items: [
          { text: 'MIT Asian Christian Fellowship', href: 'http://acf.mit.edu/', logos: [{ src: '/logos/fellowships/mit-acf.png', dark: true }] },
          { text: 'Asian Christian Fellowship, CMU and Pitt', href: 'https://acfpcc.org/', logos: [{ src: '/logos/fellowships/cmu.png' }, { src: '/logos/fellowships/pitt.png' }] },
          { text: 'Reformed University Fellowship at Pitt', href: 'https://ruf.org/ministry/at-the-university-of-pittsburgh/', logos: [{ src: '/logos/fellowships/ruf.svg' }] },
        ],
      },
    ],
  },
  {
    title: 'KW Redeemer Presbyterian Church',
    short: 'KW Redeemer Church',
    scene: 'church',
    Icon: Church,
    logo: '/kwr.jpg',
    logoScale: 1.12,
    gradient: 'from-stone-400 to-stone-800',
    tilt: 4,
    photos: [],
    role: 'Member',
    dates: '2023 - Present',
    description: 'My home church in Kitchener-Waterloo.',
    highlights: [
      {
        heading: 'Serving',
        items: [{ text: 'Audio-visual team' }],
      },
      {
        heading: 'Also attended',
        items: [
          { text: 'Trinity Cambridge Church, Cambridge, MA', href: 'https://trinitycambridge.com/' },
          { text: 'Redeemer Bible Fellowship, Mountain View, CA', href: 'https://www.redeemermv.org/' },
          { text: 'City Reformed Presbyterian Church, Pittsburgh', href: 'https://cityreformed.org/' },
        ],
      },
    ],
  },
  {
    title: 'Mecha Mayhem',
    scene: 'mecha',
    Icon: Bot,
    gradient: 'from-slate-500 to-slate-900',
    tilt: -3,
    photos: ['/gallery/received_2030490920804957.jpeg'],
    // Official highlight videos from the organisers' YouTube channel (Western Mechatronics).
    videos: [
      { id: '2-zlU1ZHX_k', year: '2026', label: 'Trailer', title: 'Mecha Mayhem 2026 Trailer' },
      { id: '-OsNzG_zMWM', year: '2026', label: 'Finals', title: 'Mecha Mayhem 2026 Finals Teaser' },
      { id: 'e-PBs0b2zsc', label: "Canada's Largest Robotics Tournament", title: "Mecha Mayhem: Canada's Largest Robotics Tournament" },
    ],
    role: 'Key Volunteer & AV Coordinator',
    dates: '2023 - Present',
    description:
      "Helping run Canada's largest robotics competition as a key volunteer and AV coordinator. Held every February at the BMO Centre in Calgary, it was Canada's first VEX Robotics Signature Event.",
    // From mechamayhem.ca, December 2026.
    stats: [
      { value: '250+', label: 'teams from around the world' },
      { value: '12', label: 'qualifying spots for VEX Worlds' },
      { value: '4', label: 'divisions, elementary school to university' },
      { value: '3', label: 'days of competition' },
    ],
    highlights: [
      {
        heading: 'More',
        items: [
          { text: 'Event website', href: 'https://www.mechamayhem.ca/' },
          { text: 'Every livestream on YouTube', href: 'https://www.youtube.com/@WestMechRobotics/streams' },
        ],
      },
    ],
  },
  {
    title: 'UW Varsity Ultimate Frisbee',
    short: 'Varsity Ultimate',
    scene: 'frisbee',
    Icon: Disc3,
    gradient: 'from-yellow-300 to-amber-600',
    tilt: 5,
    photos: ['/gallery/img_4557.jpg', '/gallery/PXL_20230729_180615293.MP.jpg'],
    role: 'Team Captain (2023)',
    dates: '2022 - 2025',
    description: 'Played varsity ultimate for Waterloo and captained the team in 2023.',
  },
  {
    title: '351 Silver Star Royal Canadian Air Cadets',
    short: '351 Air Cadets',
    scene: 'cadets',
    Icon: Plane,
    gradient: 'from-sky-400 to-blue-800',
    tilt: -4,
    // Ordered so the collage leads with the medal and award moments.
    photos: [
      '/gallery/cadets-strathcona.jpg',
      '/gallery/cadets-youth-excellence.jpg',
      '/gallery/cadets-top-cadet.jpg',
      '/gallery/cadets-graduation.jpg',
      '/gallery/Lam2.png',
      '/gallery/cadets-band.jpg',
      '/gallery/cadets-wings-dunk.jpg',
      '/gallery/pilot-1.jpg',
    ],
    role: 'Warrant Officer Second Class',
    dates: '2017 - 2022',
    description:
      'Five years in the Royal Canadian Air Cadets, rising to Warrant Officer Second Class and receiving the Lord Strathcona Trust Fund Medal.',
    // Most important first. `href` links to the official page where one exists.
    highlights: [
      {
        heading: 'Awards',
        items: [
          {
            text: 'Lord Strathcona Trust Fund Medal',
            href: 'https://www.canada.ca/en/department-national-defence/services/cadets-junior-canadian-rangers/cjcr-policy/cjcrgporders/5000/5027-4.html',
            medal: 'strathcona',
          },
          {
            text: 'Air Cadet Service Medal, with bar for five years',
            href: 'https://www.canada.ca/en/department-national-defence/services/cadets-junior-canadian-rangers/cadets/honours-recognition/chapter-5.html',
            medal: 'service',
          },
          {
            text: 'Canada Company Youth Excellence Award',
            href: 'https://www.canadacompany.ca/en/our-initiatives/',
          },
          {
            text: 'Power Pilot Training Course Scholarship',
            href: 'https://www.aircadetleague.on.ca/Power-Pilot-Scholarship-Course',
          },
          { text: 'Top Air Cadet, Chief Flying Instructor Award, Gander' },
          {
            text: 'Air Line Pilots Association Award',
            href: 'https://aircadetleague.com/descriptions-of-flying-training-awards/',
          },
          { text: "Commander's Coin, Regional Cadet Support Unit" },
        ],
      },
      {
        heading: 'Positions',
        items: [
          { text: 'Deputy Squadron Commander' },
          { text: 'Training Warrant Officer' },
          { text: 'Flight Commander, Starfighter Flight' },
          { text: 'Principal Trumpeter, playing the Last Post at Remembrance Day and Battle of Hong Kong ceremonies' },
        ],
      },
      {
        heading: 'Badges',
        // Highest level of each proficiency insignia (CJCR dress instructions, annex F).
        items: [
          {
            text: 'Excellence Fitness Badge',
            href: 'https://www.canada.ca/en/department-national-defence/services/cadets-junior-canadian-rangers/cjcr-policy/cjcr-dress-instructions/chapter-3/annex-f.html',
          },
          {
            text: 'Distinguished Marksman Badge',
            href: 'https://www.canada.ca/en/department-national-defence/services/cadets-junior-canadian-rangers/cjcr-policy/cjcr-dress-instructions/chapter-3/annex-f.html',
          },
        ],
      },
      {
        heading: 'Licences',
        items: [
          {
            text: 'Private Pilot Licence',
            href: 'https://tc.canada.ca/en/aviation/licensing-pilots-personnel/flight-crew-licences-permits-ratings/apply-pilot-permit-licence',
          },
          {
            text: 'Restricted Operator Certificate, Aeronautical (radio)',
            href: 'https://ised-isde.canada.ca/site/spectrum-management-telecommunications/en/licences-and-certificates/radio-authorizations/radio-operator-certification/restricted-operator-certificate-aeronautical-roc',
          },
          {
            text: 'Basic Drone Pilot Certificate',
            href: 'https://tc.canada.ca/en/aviation/drone-safety/drone-pilot-licensing',
          },
        ],
      },
    ],
  },
  {
    title: 'Gospel Sharing',
    scene: 'podcast',
    Icon: Podcast,
    gradient: 'from-emerald-500 to-emerald-900',
    photos: [],
    role: 'Podcast episode',
    description: 'A podcast episode where I share the gospel and what my faith means to me.',
    embed: 'https://open.spotify.com/embed/episode/4mcgPbxIKla8fhRaeSabwM',
    // Self-hosted recordings in /public/about/gospel, drawn to look like the Spotify embed.
    // Durations are shown before the audio loads.
    // Newest first, so they read on from the Spotify episode above (Fall 2026).
    recordings: [
      { n: 5, term: 'Fall 2025', duration: 1103 },
      { n: 4, term: 'Winter 2025', duration: 934 },
      { n: 3, term: 'Spring 2024', duration: 3161 },
      { n: 2, term: 'Fall 2023', duration: 984 },
      { n: 1, term: 'Spring 2023', duration: 902 },
    ].map(({ n, term, duration }) => ({
      title: `Gospel Sharing #${n}`,
      subtitle: `${term} · UWCCF`,
      duration,
      cover: '/about/gospel/cover.jpg',
      src: `/about/gospel/gospel-sharing-${n}.m4a`,
    })),
    highlights: [
      {
        heading: 'Listen',
        items: [{ text: 'Open in Spotify', href: 'https://open.spotify.com/episode/4mcgPbxIKla8fhRaeSabwM' }],
      },
    ],
  },
  {
    title: 'Running',
    scene: 'running',
    Icon: Footprints,
    gradient: 'from-orange-500 to-orange-900',
    // Cambridge Half 2024, SF Half 2025, Fools Dual 2026. Each has a WebP copy of the same name.
    photos: [1, 2, 3].map((n) => `/about/running/running-${n}.jpg`),
    role: 'Road races',
    dates: '2024 - Present',
    description: 'Races I have run so far, from 5K to the half marathon.',
    races: RACES,
    strava: 'https://www.strava.com/athletes/46682985',
  },
  {
    title: 'Coffee Setup',
    scene: 'coffee',
    Icon: Coffee,
    gradient: 'from-amber-600 to-stone-900',
    // Photos in /public/about/coffee, each with a WebP copy of the same name.
    photos: [1, 2, 3, 4, 5, 6].map((n) => `/about/coffee/coffee-${n}.jpg`),
    // The button on the card switches it into the game.
    game: { Component: LatteGame, title: 'Latte simulator', button: 'Make a latte', label: 'Grind, pull and pour in the 3D simulator' },
    role: 'Home espresso and latte art',
    description: "What's on my counter, and some of the lattes it's made. Try pulling a shot and pouring one yourself.",
    gear: [
      { name: 'Breville Bambino Plus', role: 'Espresso', Icon: EspressoMachineIcon },
      { name: 'Fellow Opus 2', role: 'Grinder', Icon: GrinderIcon },
      { name: 'Normcore', role: 'Accessories', Icon: TamperIcon },
    ],
  },
];

const bio =
  "I'm a Mechanical Engineering student at the University of Waterloo. I like to work on cool things. I also am a devout Christian, pilot, former Air Cadet, Varsity Frisbee Athlete, photographer and F1 enthusiast. Check out some of my work!";

const fadeUp = {
  initial: { opacity: 0, y: 30 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true },
  transition: { duration: 0.7 },
};

function SectionHeading({ eyebrow, children }) {
  return (
    <div className="text-center mb-12">
      <p className="text-sm uppercase tracking-[0.3em] text-accent mb-4">{eyebrow}</p>
      <h2 className="text-4xl md:text-5xl font-light text-slate-900 dark:text-ivory-light">{children}</h2>
    </div>
  );
}

export default function About() {
  // Gentle scroll snapping on this page only, so scrolling comes to rest on the map.
  useScrollSnap();

  const [visitorCount, setVisitorCount] = useState(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    // Read-only: the homepage is what increments the counter.
    fetch('https://api.counterapi.dev/v1/mlam-portfolio/visits')
      .then((res) => res.json())
      .then((data) => {
        if (typeof data?.count === 'number') setVisitorCount(data.count);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-ivory-light dark:bg-slate-900">
      <Link
        to="/"
        className="fixed top-2 left-2 sm:top-4 sm:left-4 md:top-6 md:left-6 z-50 p-2 sm:p-3 rounded-full bg-ivory-light dark:bg-slate-800 shadow-lg border border-ivory-dark dark:border-slate-700 text-slate-800 dark:text-ivory-light hover:text-accent transition-colors"
        aria-label="Back to home"
      >
        <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
      </Link>
      <Header />

      {/* Intro: the bio lives on the back of the ID card */}
      <section className="pt-20 md:pt-24 pb-20 px-6">
        <motion.div
          {...fadeUp}
          className="max-w-4xl mx-auto flex flex-col md:flex-row items-center md:items-start gap-10 md:gap-16"
        >
          <div className="md:order-2 flex-shrink-0">
            <IdCard bio={bio} />
          </div>
          <div className="md:order-1 text-center md:text-left md:pt-72">
            <p className="text-sm uppercase tracking-[0.3em] text-accent mb-2">About</p>
            <h1 className="text-4xl md:text-6xl font-light text-slate-900 dark:text-ivory-light tracking-tight">
              Makis Lam
            </h1>
            <p className="mt-2 text-cloud-dark dark:text-cloud-light">Mechanical Engineering @ UWaterloo</p>
            <p className="mt-6 max-w-sm text-cloud-dark dark:text-cloud-light">
              Here's my badge. Give it a spin, the back has the details.
            </p>
          </div>
        </motion.div>
      </section>

      {/* Leadership */}
      {/* snap-center: the page settles here with the heading and the whole map in view */}
      <section className="py-16 md:py-12 snap-center bg-ivory dark:bg-slate-800">
        <motion.div {...fadeUp} className="max-w-5xl mx-auto px-6">
          <SectionHeading eyebrow="Leadership & Community">
            Beyond the <span className="font-medium">Lab</span>
          </SectionHeading>
        </motion.div>
        <motion.div {...fadeUp}>
          <LeadershipMap items={leadership} />
        </motion.div>
      </section>

      {/* Gallery */}
      <section className="py-20 px-1 md:px-6 bg-ivory dark:bg-slate-800">
        <div className="max-w-7xl mx-auto">
          <motion.div {...fadeUp}>
            <SectionHeading eyebrow="A collection of moments">
              Photo <span className="font-medium">Gallery</span>
            </SectionHeading>
          </motion.div>
          <PhotoGallery />
        </div>
      </section>

      {typeof visitorCount === 'number' && (
        <p className="py-6 pr-6 text-[10px] text-cloud dark:text-cloud-light text-right opacity-50 select-none">
          {visitorCount.toLocaleString()} visits
        </p>
      )}
    </div>
  );
}
