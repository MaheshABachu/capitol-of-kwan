import type { Trip } from '../lib/db'

// Starter plan from docs/2027-goals.md → "2027 Plan", plus the Adventure goal countries as undated ideas.
export const tripSeed: Omit<Trip, 'id'>[] = [
  { kind: 'trip', title: 'Miami', place: 'Miami, FL', country: 'United States', startOn: '2027-01-03', endOn: '2027-01-06', status: 'planned' },
  { kind: 'event', title: 'Back to school', startOn: '2027-01-11', status: 'planned' },
  { kind: 'trip', title: 'Big Bend', place: 'Big Bend National Park, TX', country: 'United States', startOn: '2027-01-15', endOn: '2027-01-18', status: 'planned' },
  { kind: 'event', title: 'Gina Hinojosa inauguration', startOn: '2027-01-19', status: 'planned' },
  { kind: 'trip', title: 'Colorado', place: 'Colorado', country: 'United States', startOn: '2027-01-29', endOn: '2027-02-01', status: 'planned' },
  { kind: 'trip', title: 'Chicago', place: 'Chicago, IL', country: 'United States', startOn: '2027-03-05', endOn: '2027-03-08', status: 'planned' },
  { kind: 'event', title: 'Longhorn Run', startOn: '2027-04-17', status: 'planned' },
  { kind: 'event', title: 'Feast of Our Lady of Guadalupe', startOn: '2027-12-12', status: 'planned' },
  { kind: 'trip', title: 'Mexico', country: 'Mexico', status: 'idea' },
  { kind: 'trip', title: 'Guatemala', country: 'Guatemala', status: 'idea' },
  { kind: 'trip', title: 'Colombia', country: 'Colombia', status: 'idea' },
  { kind: 'trip', title: 'Argentina', country: 'Argentina', status: 'idea' },
  { kind: 'trip', title: 'Peru', country: 'Peru', status: 'idea' },
]

// Sample countries for the starter plan (not shown to new accounts by default).
export const goalCountries = ['Mexico', 'Guatemala', 'Colombia', 'Argentina', 'Peru']
