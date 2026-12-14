import React, { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, HandHeart, Church, Bot, Disc3, Plane, Coffee, ChevronDown } from 'lucide-react';
import Header from '@/components/portfolio/Header';
import PhotoGallery from '@/components/portfolio/PhotoGallery';
import LeadershipMap from '@/components/portfolio/LeadershipMap';
import IdCard from '@/components/portfolio/IdCard';

// Only downloaded once someone opens the game.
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
        heading: 'Fellowships visited',
        items: [
          { text: 'MIT Asian Christian Fellowship', href: 'http://acf.mit.edu/' },
          { text: 'Asian Christian Fellowship, CMU and Pitt', href: 'https://acfpcc.org/' },
          { text: 'Reformed University Fellowship at Pitt', href: 'https://ruf.org/ministry/at-the-university-of-pittsburgh/' },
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
        // Top levels of the two proficiency insignia (CJCR Dress Instructions, Annex F).
        items: [
          {
            text: 'Cadet Fitness Assessment, Excellence level',
            href: 'https://www.canada.ca/en/department-national-defence/services/cadets-junior-canadian-rangers/cjcr-policy/cjcr-dress-instructions/chapter-3/annex-f.html',
          },
          {
            text: 'Distinguished Marksman',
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
];

// Non-engineering projects. `embed` is a Spotify embed URL (open.spotify.com/embed/...).
const otherProjects = [
  {
    title: 'Gospel Sharing',
    description: 'A podcast episode where I share the gospel and what my faith means to me.',
    link: 'https://open.spotify.com/episode/4mcgPbxIKla8fhRaeSabwM',
    embed: 'https://open.spotify.com/embed/episode/4mcgPbxIKla8fhRaeSabwM',
  },
];

const bio =
  "I'm a Mechanical Engineering student at the University of Waterloo. I like to work on cool things. I also am a devout Christian, pilot, former Air Cadet, Varsity Frisbee Athlete, photographer and F1 enthusiast. Check out some of my work!";

const coffeeGear = [
  { name: 'Breville Bambino Plus', role: 'Espresso' },
  { name: 'Fellow Opus 2', role: 'Grinder' },
  { name: 'Normcore', role: 'Most of the accessories' },
];

// Photos in /public/about/coffee as coffee-N.jpg / coffee-N.webp.
const coffeePhotos = [1, 2, 3, 4, 5, 6];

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

// Collapsed by default: a one-line summary that opens to show the gear and photos.
function CoffeeCard() {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-2xl bg-ivory dark:bg-slate-800 border border-ivory-dark dark:border-slate-700 shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-4 p-5 md:p-6 text-left"
      >
        <span>
          <span className="flex items-center gap-2 text-xl font-medium text-slate-900 dark:text-ivory-light">
            <Coffee className="w-5 h-5 text-accent" /> Coffee Setup
          </span>
          <span className="mt-1 block text-cloud-dark dark:text-cloud-light">
            Home espresso and latte art. Pull a shot and pour one yourself.
          </span>
        </span>
        <ChevronDown
          className={`w-5 h-5 flex-shrink-0 text-cloud-dark dark:text-cloud-light transition-transform duration-300 ${open ? 'rotate-180' : ''}`}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="overflow-hidden"
          >
            <div className="px-5 md:px-6 pb-5 md:pb-6">
              {/* The game is the main event; it loads as soon as the card opens. */}
              <Suspense fallback={<p className="text-sm text-cloud-dark dark:text-cloud-light">Warming up…</p>}>
                <LatteGame />
              </Suspense>
              <ul className="mt-5 flex flex-wrap gap-2">
                {coffeeGear.map((g) => (
                  <li
                    key={g.name}
                    className="rounded-full bg-ivory-light dark:bg-slate-900 border border-ivory-dark dark:border-slate-700 px-3 py-1.5 text-sm"
                  >
                    <span className="font-medium text-slate-900 dark:text-ivory-light">{g.name}</span>
                    <span className="ml-2 text-cloud-dark dark:text-cloud-light">{g.role}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-5 mb-2 text-xs uppercase tracking-[0.2em] text-cloud-dark dark:text-cloud-light">
                Some of my real ones
              </p>
              <div className="grid grid-cols-6 gap-1.5 md:gap-2">
                {coffeePhotos.map((n) => (
                  <picture key={n}>
                    <source srcSet={`/about/coffee/coffee-${n}.webp`} type="image/webp" />
                    <img
                      src={`/about/coffee/coffee-${n}.jpg`}
                      alt="Latte art"
                      loading="lazy"
                      className="w-full aspect-square object-cover rounded-lg"
                    />
                  </picture>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function About() {
  // Gentle scroll snapping on this page only, so scrolling comes to rest on the map.
  useEffect(() => {
    const root = document.documentElement;
    root.style.scrollSnapType = 'y proximity';
    return () => {
      root.style.scrollSnapType = '';
    };
  }, []);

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

      {/* Other projects */}
      <section className="py-20 px-6">
        <motion.div {...fadeUp} className="max-w-3xl mx-auto">
          <SectionHeading eyebrow="Beyond Engineering">
            Other <span className="font-medium">Projects</span>
          </SectionHeading>
          <div className="space-y-8">
            {otherProjects.map((p) => (
              <div
                key={p.title}
                className="rounded-2xl bg-ivory dark:bg-slate-800 border border-ivory-dark dark:border-slate-700 p-5 md:p-6 shadow-sm"
              >
                <h3 className="text-xl font-medium text-slate-900 dark:text-ivory-light">{p.title}</h3>
                <p className="mt-1 mb-4 text-cloud-dark dark:text-cloud-light">{p.description}</p>
                {p.embed && (
                  <iframe
                    title={p.title}
                    src={p.embed}
                    width="100%"
                    height="152"
                    loading="lazy"
                    allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                    className="rounded-xl border-0"
                  />
                )}
                <a
                  href={p.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-block text-sm text-accent hover:underline"
                >
                  Open in Spotify →
                </a>
              </div>
            ))}
            <CoffeeCard />
          </div>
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
