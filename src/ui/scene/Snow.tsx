import { memo } from 'react'
/** Neige qui tombe devant la rue (GDD §10.8) : deux rideaux de flocons carrés. `heavy` : le blizzard du Trappeur blanc. */
export const Snow = memo(function Snow({ heavy = false }: { heavy?: boolean }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className={`fx-snow fx-snow-far ${heavy ? 'fx-snow-heavy' : ''}`} />
      <div className={`fx-snow ${heavy ? 'fx-snow-heavy' : ''}`} />
    </div>
  )
})
