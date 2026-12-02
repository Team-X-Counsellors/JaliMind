// Single source for hotlines shown on the marketing site. Same numbers JaliBot and anonymous chat use.
export interface CrisisLine {
  country: string;
  name: string;
  phone: string;
}

export const crisisLines: CrisisLine[] = [
  { country: 'Kenya', name: 'Befrienders Kenya (Mon-Fri 9am-5pm)', phone: '+254 722 178 177' },
  { country: 'Nigeria', name: 'SURPIN', phone: '0800 078 7746' },
  { country: 'Ghana', name: 'Mental Health Authority', phone: '0800 678 678' },
  { country: 'South Africa', name: 'SADAG Suicide Crisis Helpline', phone: '0800 567 567' },
];

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;
