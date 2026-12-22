/** Noms de villes (GDD §10.4) : préfixe + suffixe. Le suffixe porte son séparateur (espace ou tiret). */
export const FIRST_TOWN_NAME = 'Dusty Gulch'

export const TOWN_PREFIXES = [
  'Dusty', 'Rattlesnake', 'Coyote', 'Buzzard', 'Dead Mule', 'Whiskey', 'Cactus', 'Lonesome', 'Sidewinder',
  'Broken Spur', 'Greasy', 'Muddy', 'Lucky', 'Tumbleweed', 'Bouse', 'Saint-Crotale', 'Trou-Perdu', 'Poussière',
] as const

export const TOWN_SUFFIXES = [
  ' Gulch', ' Creek', ' Springs', ' Flats', ' Canyon', ' Junction', ' Ridge', ' Hollow', ' Bend', ' Mesa',
  ' Gap', ' Wells', ' City', '-sur-Sable', '-les-Bains',
] as const
