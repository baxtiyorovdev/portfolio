import { emailHref, phoneHref } from "@/lib/portfolio";
import type { About } from "@/types";
import { ContactForm } from "./ContactForm";

/** Heading, direct contacts and the form: the last stop on the home page and the top of /contact. */
export function ContactPanel({ about, heading: Heading = "h2" }: { about: About; heading?: "h1" | "h2" }) {
  return (
    <div>
      <Heading>Let’s start a conversation</Heading>
      <p>Open to internships, freelance work and junior front-end roles.</p>
      <p className="direct">
        <a href={emailHref(about)}>{about.social.email}</a>
        <a href={phoneHref(about)}>{about.social.phone}</a>
      </p>
      <ContactForm />
    </div>
  );
}
