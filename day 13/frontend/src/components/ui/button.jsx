const variants = {
  primary: "bg-accent text-accent-foreground hover:bg-accent/90",
  ghost: "text-muted-foreground hover:bg-hover hover:text-foreground",
  outline: "border border-line text-foreground hover:bg-hover",
};

export function Button({
  variant = "ghost",
  className = "",
  type = "button",
  ...props
}) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:pointer-events-none disabled:opacity-50 ${variants[variant] ?? variants.ghost} ${className}`}
      {...props}
    />
  );
}
