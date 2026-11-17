import { NextResponse } from "next/server";
import { getHomepageCatalog } from "../../../lib/catalogCache";
import { buildHomeFeed } from "../../../lib/homeFeed";
import { getApprovedHomeReviews } from "../../../lib/reviewCache";
import { getPublicHomeSettings } from "../../../lib/siteSettings";

export const revalidate = 300;

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const offset = Math.max(
    0,
    Math.min(500, Number.parseInt(searchParams.get("offset") || "0", 10) || 0),
  );
  const limit = Math.max(
    1,
    Math.min(12, Number.parseInt(searchParams.get("limit") || "12", 10) || 12),
  );
  const [catalog, home] = await Promise.all([
    getHomepageCatalog(),
    getPublicHomeSettings(),
  ]);
  const saleEndDate =
    process.env.SALE_ENDS_AT || process.env.NEXT_PUBLIC_SALE_ENDS_AT || null;
  const reviews = await getApprovedHomeReviews();
  const feed = buildHomeFeed({
    products: catalog.products,
    categories: catalog.categories,
    reviews,
    roomPhoto: home.roomPhoto,
    saleEndDate,
  });
  return NextResponse.json(
    {
      items: feed.slice(offset, offset + limit),
      total: feed.length,
      hasMore: offset + limit < feed.length,
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=86400",
      },
    },
  );
}
