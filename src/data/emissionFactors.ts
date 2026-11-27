export type EmissionUnit = 'kg_co2_per_vehicle_km' | 'kg_co2_per_passenger_km';

export interface VerifiedEmissionFactor {
  id: string;
  mode: 'car' | 'two_wheeler' | 'three_wheeler' | 'bus' | 'walking' | 'cycling';
  label: string;
  supported: true;
  factor: number;
  factorWithUplift?: number;
  unit: EmissionUnit;
  sourceTitle: string;
  publishingOrg: string;
  sourceUrl: string;
  pageAndTable: string;
  assumptions: string;
}

export interface UnsupportedTransportMode {
  id: string;
  mode: 'metro_rail' | 'suburban_rail' | 'electric_car' | 'electric_two_wheeler';
  label: string;
  supported: false;
  reason: string;
}

export type TransportFactorEntry = VerifiedEmissionFactor | UnsupportedTransportMode;

const WRI_DOC_TITLE = 'India Specific Road Transport Emission Factors (Version 1.0, 2015)';
const WRI_PUBLISHER = 'India GHG Program (WRI India, TERI, CII)';
const WRI_URL =
  'https://shaktifoundation.in/wp-content/uploads/2017/06/WRI-2015-India-Specific-Road-Transport-Emission-Factors.pdf';

/**
 * Primary-source verified transport emission factors.
 * Modes without verified primary-source factors are explicitly marked `supported: false`.
 */
export const TRANSPORT_EMISSION_FACTORS: readonly TransportFactorEntry[] = [
  {
    id: 'car_hatchback_petrol_lt1400',
    mode: 'car',
    label: 'Hatchback Car (<1400 CC, Petrol/Gasoline)',
    supported: true,
    factor: 0.130,
    factorWithUplift: 0.140,
    unit: 'kg_co2_per_vehicle_km',
    sourceTitle: WRI_DOC_TITLE,
    publishingOrg: WRI_PUBLISHER,
    sourceUrl: WRI_URL,
    pageAndTable: 'Section 5.3.1, Printed p. 28 (PDF p. 30), Sr. No. 5',
    assumptions:
      'Tailpipe CO2 per vehicle-km from ARAI/public fuel efficiency with 8% CRRI real-world uplift (0.140). Divide by occupancy before comparing against passenger-km modes.',
  },
  {
    id: 'car_hatchback_diesel_lt1400',
    mode: 'car',
    label: 'Hatchback Car (<1400 CC, Diesel)',
    supported: true,
    factor: 0.117,
    factorWithUplift: 0.126,
    unit: 'kg_co2_per_vehicle_km',
    sourceTitle: WRI_DOC_TITLE,
    publishingOrg: WRI_PUBLISHER,
    sourceUrl: WRI_URL,
    pageAndTable: 'Section 5.3.1, Printed p. 28 (PDF p. 30), Sr. No. 23',
    assumptions:
      'Tailpipe CO2 per vehicle-km with 8% CRRI real-world uplift (0.126). Divide by occupancy before comparing against passenger-km modes.',
  },
  {
    id: 'car_small_cng_lt800',
    mode: 'car',
    label: 'Small Car (<800 CC, CNG)',
    supported: true,
    factor: 0.063,
    factorWithUplift: 0.068,
    unit: 'kg_co2_per_vehicle_km',
    sourceTitle: WRI_DOC_TITLE,
    publishingOrg: WRI_PUBLISHER,
    sourceUrl: WRI_URL,
    pageAndTable: 'Section 5.3.1, Printed p. 28 (PDF p. 30), Sr. No. 2',
    assumptions:
      'Tailpipe CO2 per vehicle-km with 8% CRRI real-world uplift (0.068). Divide by occupancy before comparing against passenger-km modes.',
  },
  {
    id: 'car_sedan_petrol_lt1600',
    mode: 'car',
    label: 'Sedan Car (<1600 CC, Petrol/Gasoline)',
    supported: true,
    factor: 0.142,
    factorWithUplift: 0.153,
    unit: 'kg_co2_per_vehicle_km',
    sourceTitle: WRI_DOC_TITLE,
    publishingOrg: WRI_PUBLISHER,
    sourceUrl: WRI_URL,
    pageAndTable: 'Section 5.3.1, Printed p. 28 (PDF p. 30), Sr. No. 10',
    assumptions:
      'Tailpipe CO2 per vehicle-km with 8% CRRI real-world uplift (0.153). Divide by occupancy before comparing against passenger-km modes.',
  },
  {
    id: 'car_suv_diesel_lt2500',
    mode: 'car',
    label: 'SUV (<2500 CC, Diesel)',
    supported: true,
    factor: 0.195,
    factorWithUplift: 0.210,
    unit: 'kg_co2_per_vehicle_km',
    sourceTitle: WRI_DOC_TITLE,
    publishingOrg: WRI_PUBLISHER,
    sourceUrl: WRI_URL,
    pageAndTable: 'Section 5.3.1, Printed p. 28 (PDF p. 30), Sr. No. 35',
    assumptions:
      'Tailpipe CO2 per vehicle-km with 8% CRRI real-world uplift (0.210). Divide by occupancy before comparing against passenger-km modes.',
  },
  {
    id: 'two_wheeler_scooter_lt110',
    mode: 'two_wheeler',
    label: 'Scooter (<110 CC, Petrol)',
    supported: true,
    factor: 0.0334,
    factorWithUplift: 0.0368,
    unit: 'kg_co2_per_vehicle_km',
    sourceTitle: WRI_DOC_TITLE,
    publishingOrg: WRI_PUBLISHER,
    sourceUrl: WRI_URL,
    pageAndTable: 'Section 5.1.1, Printed p. 24 (PDF p. 26), Sr. No. 1',
    assumptions:
      'Tailpipe CO2 per vehicle-km with 10% real-world uplift (0.0368). Divide by rider count before comparing against passenger-km modes.',
  },
  {
    id: 'two_wheeler_motorcycle_lt125',
    mode: 'two_wheeler',
    label: 'Motorcycle (<125 CC, Petrol)',
    supported: true,
    factor: 0.0290,
    factorWithUplift: 0.0319,
    unit: 'kg_co2_per_vehicle_km',
    sourceTitle: WRI_DOC_TITLE,
    publishingOrg: WRI_PUBLISHER,
    sourceUrl: WRI_URL,
    pageAndTable: 'Section 5.1.1, Printed p. 24 (PDF p. 26), Sr. No. 4',
    assumptions:
      'Tailpipe CO2 per vehicle-km with 10% real-world uplift (0.0319). Divide by rider count before comparing against passenger-km modes.',
  },
  {
    id: 'three_wheeler_cng',
    mode: 'three_wheeler',
    label: 'Auto-Rickshaw (CNG)',
    supported: true,
    factor: 0.10768,
    unit: 'kg_co2_per_vehicle_km',
    sourceTitle: WRI_DOC_TITLE,
    publishingOrg: WRI_PUBLISHER,
    sourceUrl: WRI_URL,
    pageAndTable: 'Section 5.2.1, Printed p. 26 (PDF p. 28), Sr. No. 3',
    assumptions:
      'Tailpipe CO2 per vehicle-km assuming 25 km/kg fuel efficiency (Section 5.2, p. 25). Divide by passenger occupancy when comparing per passenger-km.',
  },
  {
    id: 'bus_intracity_srtu',
    mode: 'bus',
    label: 'Intracity Public Bus (SRTU Average)',
    supported: true,
    factor: 0.015161,
    unit: 'kg_co2_per_passenger_km',
    sourceTitle: WRI_DOC_TITLE,
    publishingOrg: WRI_PUBLISHER,
    sourceUrl: WRI_URL,
    pageAndTable: 'Section 5.4 & 5.4.1, Printed pp. 29-30 (PDF pp. 31-32)',
    assumptions:
      'Passenger-km weighted average across State Road Transport Undertakings (diesel/CNG mix). Explicitly NOT applicable to BRTS or intercity coaches.',
  },
  {
    id: 'walking',
    mode: 'walking',
    label: 'Walking',
    supported: true,
    factor: 0,
    unit: 'kg_co2_per_passenger_km',
    sourceTitle: 'Physical boundary (zero tailpipe fuel combustion)',
    publishingOrg: 'N/A',
    sourceUrl: WRI_URL,
    pageAndTable: 'N/A (non-motorized zero tailpipe emissions)',
    assumptions: 'Operational tailpipe emissions only; dietary/lifecycle emissions excluded.',
  },
  {
    id: 'cycling',
    mode: 'cycling',
    label: 'Cycling',
    supported: true,
    factor: 0,
    unit: 'kg_co2_per_passenger_km',
    sourceTitle: 'Physical boundary (zero tailpipe fuel combustion)',
    publishingOrg: 'N/A',
    sourceUrl: WRI_URL,
    pageAndTable: 'N/A (non-motorized zero tailpipe emissions)',
    assumptions: 'Operational tailpipe emissions only; bicycle manufacturing/dietary lifecycle excluded.',
  },
  {
    id: 'metro_rail_unsupported',
    mode: 'metro_rail',
    label: 'Metro Rail',
    supported: false,
    reason:
      'Excluded: Not covered in India Specific Road Transport Emission Factors (2015); requires city-specific metro grid electricity and ridership primary documentation.',
  },
  {
    id: 'suburban_rail_unsupported',
    mode: 'suburban_rail',
    label: 'Suburban Electric Rail',
    supported: false,
    reason:
      'Excluded: Not covered in India Specific Road Transport Emission Factors (2015); requires verified Indian Railways primary emission factor table.',
  },
  {
    id: 'electric_car_unsupported',
    mode: 'electric_car',
    label: 'Electric Car (EV)',
    supported: false,
    reason:
      'Excluded: Requires verified CEA India grid emission factor (kg CO2/kWh) paired with vehicle-specific Wh/km consumption.',
  },
  {
    id: 'electric_two_wheeler_unsupported',
    mode: 'electric_two_wheeler',
    label: 'Electric Two-Wheeler',
    supported: false,
    reason:
      'Excluded: Requires verified CEA India grid emission factor (kg CO2/kWh) paired with two-wheeler Wh/km consumption.',
  },
];
