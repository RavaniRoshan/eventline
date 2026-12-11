export const E2E_ADMIN = {
  email: 'admin@example.com',
  password: 'AdminPassw0rd!e2e',
};

export interface E2EEventFixture {
  code: string;
  name: string;
  venue: string;
  category: string;
  daysFromNow: number;
  pricePaise: number;
  capacity: number;
  seatsAvailable: number;
}

export const E2E_EVENTS: E2EEventFixture[] = [
  {
    code: 'E2E-REACT',
    name: 'React Summit E2E',
    venue: 'HICC Hyderabad',
    category: 'conference',
    daysFromNow: 3,
    pricePaise: 249_900,
    capacity: 100,
    seatsAvailable: 100,
  },
  {
    code: 'E2E-JAZZ',
    name: 'Jazz Night E2E',
    venue: 'Blue Frog',
    category: 'concert',
    daysFromNow: 5,
    pricePaise: 99_900,
    capacity: 50,
    seatsAvailable: 50,
  },
  {
    code: 'E2E-SOLD',
    name: 'Sold Out E2E',
    venue: 'Lamakaan',
    category: 'theatre',
    daysFromNow: 7,
    pricePaise: 19_900,
    capacity: 20,
    seatsAvailable: 0,
  },
  {
    code: 'E2E-SPORT',
    name: 'Cricket E2E',
    venue: 'Uppal Stadium',
    category: 'sports',
    daysFromNow: 9,
    pricePaise: 49_900,
    capacity: 200,
    seatsAvailable: 200,
  },
];
