// Authentication, checkout, and account pages are for customers, not search results.
// Let compliant crawlers fetch the page to see noindex; API/admin routes stay blocked.
export const metadata = {
  robots: {
    index: false,
    follow: false,
    googleBot: { index: false, follow: false }
  }
};

export default function PrivateSeoLayout({ children }) {
  return children;
}
