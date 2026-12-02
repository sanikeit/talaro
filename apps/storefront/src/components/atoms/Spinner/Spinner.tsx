export const Spinner = ({ "data-testid": dataTestId }: { "data-testid"?: string }) => {
  return (
    <div
      className="w-4 h-4 border-2 border-ink border-b-transparent rounded-pill animate-spin"
      data-testid={dataTestId ?? 'spinner'}
    ></div>
  )
}
