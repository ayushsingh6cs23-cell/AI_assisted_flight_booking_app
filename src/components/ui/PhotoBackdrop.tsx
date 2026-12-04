import clsx from "clsx";

/**
 * A section with a photo, a navy gradient overlay on top, and a navy→sky
 * gradient underneath. If /public/images/<name> is missing, the browser
 * simply skips that layer and the fallback gradient shows: never broken.
 */
export function PhotoBackdrop({
  image,
  className,
  overlay = "strong",
  children,
}: {
  image: "hero.jpg" | "terminal.jpg" | "runway.jpg";
  className?: string;
  overlay?: "strong" | "soft";
  children?: React.ReactNode;
}) {
  const shade =
    overlay === "strong"
      ? "linear-gradient(180deg, rgba(5,32,60,0.78) 0%, rgba(5,32,60,0.55) 45%, rgba(5,32,60,0.88) 100%)"
      : "linear-gradient(120deg, rgba(5,32,60,0.85) 0%, rgba(5,32,60,0.35) 100%)";
  return (
    <div
      className={clsx("photo-backdrop", className)}
      style={{
        backgroundImage: `${shade}, url(/images/${image}), linear-gradient(135deg, #05203C 0%, #0b3260 45%, #0770E3 100%)`,
      }}
    >
      {children}
    </div>
  );
}
