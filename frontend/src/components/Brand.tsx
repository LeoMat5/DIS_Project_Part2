type BrandProps = {
  compact?: boolean;
};

export default function Brand({ compact = false }: BrandProps) {
  return (
    <div className={compact ? "brand brand--compact" : "brand"}>
      <strong>TETIKanta</strong>
      {!compact && <span>Terveystietokanta</span>}
    </div>
  );
}
