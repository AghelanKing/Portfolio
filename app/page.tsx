import AboutMe from "@/components/myUI/AboutMe";
import HeroLayers from "@/components/myUI/HeroLayers";
import Intro from "@/components/myUI/Intro";
import Contact from "@/components/myUI/Contact";
import Skills from "@/components/myUI/Skills";
import {
  SITE_EMAIL,
  SITE_NAME,
  SITE_ROLE,
  SITE_SOCIALS,
  SITE_URL,
} from "@/lib/site";

// Person + WebSite structured data. Every value comes from the site content.
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Person",
      "@id": `${SITE_URL}/#person`,
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      image: `${SITE_URL}/about-portrait.png`,
      jobTitle: SITE_ROLE,
      email: `mailto:${SITE_EMAIL}`,
      sameAs: SITE_SOCIALS.map((s) => s.url),
      knowsAbout: [
        "Frontend development",
        "Web design",
        "Motion design",
        "UI design",
        "React",
        "Next.js",
        "TypeScript",
        "GSAP",
        "Tailwind CSS",
        "Figma",
      ],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: `${SITE_NAME} — Portfolio`,
      inLanguage: "en",
      publisher: { "@id": `${SITE_URL}/#person` },
    },
  ],
};

export default async function Home() {
  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <Intro />
      <HeroLayers />
      <AboutMe />
      <Skills />
      <Contact />
    </div>
  );
}
