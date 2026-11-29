import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.localStorage.removeItem('artech:family-profile');
  window.localStorage.removeItem('artech:ai-consent');
  window.localStorage.removeItem('artech:language');
  window.sessionStorage.removeItem('artech:page');
});

const SAMPLE_DELHI_CITY = {
  query: 'New Delhi',
  countryFilter: 'IN',
  exactMatchFound: true,
  statusMessage: null,
  sources: ['Open-Meteo Geocoding API (GeoNames)'],
  attributions: ['Geocoding data via Open-Meteo / GeoNames (https://open-meteo.com/)'],
  exactMatches: [
    {
      id: 'om:1261481',
      name: 'New Delhi',
      state: 'National Capital Territory of Delhi',
      district: 'New Delhi',
      subdistrict: 'Chanakya Puri',
      countryCode: 'IN',
      latitude: 28.62137,
      longitude: 77.2148,
      timezone: 'Asia/Kolkata',
      population: 317797,
      featureCode: 'PPLC',
      source: 'Open-Meteo Geocoding API (GeoNames)',
      attribution: 'Geocoding data via Open-Meteo / GeoNames',
      matchType: 'exact',
      ambiguous: false,
    },
  ],
  similarMatches: [],
  results: [],
};

const MOTIHARI_NO_EXACT_ONLY_SIMILAR = {
  query: 'Motihari',
  countryFilter: 'IN',
  exactMatchFound: false,
  statusMessage: 'Exact location not found in the connected geocoding source.',
  sources: ['Open-Meteo Geocoding API (GeoNames)', 'OpenStreetMap Nominatim'],
  attributions: ['Data © OpenStreetMap contributors, ODbL 1.0'],
  exactMatches: [],
  similarMatches: [
    {
      id: 'om:10815485',
      name: 'Motīhāri',
      state: 'Bihar',
      district: 'Pashchim Champaran',
      subdistrict: 'Narkatiaganj',
      countryCode: 'IN',
      latitude: 27.09833,
      longitude: 84.54916,
      timezone: 'Asia/Kolkata',
      population: null,
      featureCode: 'PPL',
      source: 'Open-Meteo Geocoding API (GeoNames)',
      attribution: 'Open-Meteo',
      matchType: 'similar',
      ambiguous: false,
    },
  ],
  results: [],
};

const MOTIHARI_WITH_EXACT_AND_SIMILAR = {
  query: 'Motihari',
  countryFilter: 'IN',
  exactMatchFound: true,
  statusMessage: null,
  sources: ['Open-Meteo Geocoding API (GeoNames)', 'OpenStreetMap Nominatim'],
  attributions: ['Data © OpenStreetMap contributors, ODbL 1.0'],
  exactMatches: [
    {
      id: 'osm:242491597',
      name: 'Motihari',
      state: 'Bihar',
      district: 'East Champaran',
      subdistrict: 'Motihari',
      countryCode: 'IN',
      latitude: 26.6507,
      longitude: 84.9115,
      timezone: 'Asia/Kolkata',
      population: null,
      featureCode: 'place:city',
      source: 'OpenStreetMap Nominatim',
      attribution: 'Data © OpenStreetMap contributors, ODbL 1.0',
      matchType: 'exact',
      ambiguous: false,
    },
  ],
  similarMatches: MOTIHARI_NO_EXACT_ONLY_SIMILAR.similarMatches,
  results: [],
};

const DUPLICATE_AURANGABAD_RESPONSE = {
  query: 'Aurangabad',
  countryFilter: 'IN',
  exactMatchFound: true,
  statusMessage: null,
  sources: ['Open-Meteo Geocoding API (GeoNames)'],
  attributions: ['Open-Meteo'],
  exactMatches: [
    {
      id: 'om:1278149',
      name: 'Aurangabad',
      state: 'Maharashtra',
      district: 'Aurangabad District',
      subdistrict: 'Aurangabad',
      countryCode: 'IN',
      latitude: 19.8776,
      longitude: 75.3423,
      timezone: 'Asia/Kolkata',
      population: 1175116,
      featureCode: 'PPLA2',
      source: 'Open-Meteo Geocoding API (GeoNames)',
      attribution: 'Open-Meteo',
      matchType: 'exact',
      ambiguous: true,
    },
    {
      id: 'om:1278148',
      name: 'Aurangābād',
      state: 'Bihar',
      district: 'Aurangabad',
      subdistrict: 'Aurangabad',
      countryCode: 'IN',
      latitude: 24.752,
      longitude: 84.3742,
      timezone: 'Asia/Kolkata',
      population: 102244,
      featureCode: 'PPL',
      source: 'Open-Meteo Geocoding API (GeoNames)',
      attribution: 'Open-Meteo',
      matchType: 'exact',
      ambiguous: true,
    },
  ],
  similarMatches: [],
  results: [],
};

function makeAqiReport(overrides: {
  locationId?: string | null;
  name: string;
  state: string | null;
  district: string | null;
  subdistrict: string | null;
  locationSource: string | null;
  lat: number;
  lon: number;
}) {
  return {
    location: {
      locationId: overrides.locationId ?? null,
      name: overrides.name,
      state: overrides.state,
      district: overrides.district,
      subdistrict: overrides.subdistrict,
      locationSource: overrides.locationSource,
      requestedLatitude: overrides.lat,
      requestedLongitude: overrides.lon,
      gridLatitude: Number(overrides.lat.toFixed(1)),
      gridLongitude: Number(overrides.lon.toFixed(1)),
      withinIndiaBounds: true,
      sourceType: 'search',
    },
    metadata: {
      source: 'Open-Meteo Air Quality API (Atmospheric Model)',
      dataType: 'model_estimate',
      forecastDataType: 'model_forecast',
      timestamp: '2026-11-27T10:30',
      timezone: 'Asia/Kolkata',
      cpcbStatus: 'unavailable',
      modelDisclosure:
        'Values are grid-level atmospheric model estimates and forecasts, not readings from a nearby physical roadside monitoring station.',
      cpcbDisclosure:
        'Authoritative CPCB physical monitoring station observation is unavailable (no verified CPCB feed connected).',
      dataCompleteness: 'complete',
      reliabilityMessage: null,
    },
    indices: {
      usAqi: {
        standard: 'US_AQI',
        label: 'US AQI (Model Estimate)',
        value: 205,
        unit: 'USAQI',
        dataType: 'model_estimate',
        category: {
          standard: 'US_AQI',
          label: 'Very Unhealthy',
          labelHi: 'बहुत अस्वस्थ (US EPA)',
          min: 201,
          max: 300,
          tone: 'very_poor',
        },
      },
      europeanAqi: {
        standard: 'EUROPEAN_AQI',
        label: 'European AQI (Model Estimate)',
        value: 104,
        unit: 'EAQI',
        dataType: 'model_estimate',
        category: {
          standard: 'EUROPEAN_AQI',
          label: 'Extremely Poor',
          labelHi: 'अत्यंत खराब (EU)',
          min: 101,
          max: null,
          tone: 'severe',
        },
      },
      cpcbAqi: null,
    },
    pollutants: [
      { code: 'pm2_5', label: 'Fine Particulate Matter', formula: 'PM2.5', value: 150.9, unit: 'µg/m³' },
      { code: 'pm10', label: 'Coarse Particulate Matter', formula: 'PM10', value: 152.7, unit: 'µg/m³' },
      { code: 'no2', label: 'Nitrogen Dioxide', formula: 'NO₂', value: 53.2, unit: 'µg/m³' },
      { code: 'o3', label: 'Ozone', formula: 'O₃', value: 108.0, unit: 'µg/m³' },
      { code: 'so2', label: 'Sulphur Dioxide', formula: 'SO₂', value: 76.0, unit: 'µg/m³' },
      { code: 'co', label: 'Carbon Monoxide', formula: 'CO', value: 1982.0, unit: 'µg/m³' },
    ],
    hourlyForecast: [
      {
        time: '2026-11-27T10:00',
        pm2_5: 150.9,
        pm10: 152.7,
        no2: 53.2,
        o3: 108,
        so2: 76,
        co: 1982,
        us_aqi: 205,
        european_aqi: 104,
      },
    ],
  };
}

describe('Stage 2 Air Quality Dashboard UI & Strict Location Accuracy', () => {
  it('translates dashboard and family profile content immediately in both languages', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith('/api/cities')) {
        return new Response(JSON.stringify(SAMPLE_DELHI_CITY), { status: 200 });
      }
      if (url.startsWith('/api/aqi')) {
        return new Response(
          JSON.stringify(
            makeAqiReport({
              name: 'New Delhi',
              state: 'National Capital Territory of Delhi',
              district: 'New Delhi',
              subdistrict: 'Chanakya Puri',
              locationSource: 'Open-Meteo Geocoding API (GeoNames)',
              lat: 28.62137,
              lon: 77.2148,
            }),
          ),
          { status: 200 },
        );
      }
      return new Response('{}', { status: 404 });
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('205')).toBeInTheDocument();
    });

    expect(screen.getByText('104')).toBeInTheDocument();
    expect(screen.getByText('PM2.5')).toBeInTheDocument();
    expect(screen.getByText('SO₂')).toBeInTheDocument();
    expect(screen.getByText(/CPCB National AQI \(Verified Station Only\)/i)).toBeInTheDocument();

    fireEvent.change(screen.getByRole('combobox', { name: 'Select language' }), {
      target: { value: 'hi' },
    });
    expect(screen.getByText('मॉडल प्रदूषक सांद्रता')).toBeInTheDocument();
    expect(screen.getByLabelText('भारतीय शहर या कस्बा खोजें')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'खोजें' })).toBeInTheDocument();
    expect(screen.getByText('सूक्ष्म कण पदार्थ')).toBeInTheDocument();
    expect(screen.getByText('मोटे कण पदार्थ')).toBeInTheDocument();
    expect(screen.getByText('CPCB राष्ट्रीय AQI (केवल सत्यापित स्टेशन)')).toBeInTheDocument();
    expect(screen.getByText('Open-Meteo Geocoding API (GeoNames)')).toBeInTheDocument();
    expect(screen.getByText(/मापनी: US EPA/)).toBeInTheDocument();
    expect(screen.getByText('24-घंटे का प्रति घंटा मॉडल पूर्वानुमान')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'PM2.5 और PM10 (µg/m³)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'US AQI और European AQI' })).toBeInTheDocument();
    expect(
      screen.getByText(/मान वायुमंडलीय मॉडल ग्रिड के अनुमान और पूर्वानुमान हैं/),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'परिवार प्रोफ़ाइल' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'परिवार प्रोफ़ाइल' }));
    expect(await screen.findByRole('heading', { name: 'परिवार प्रोफ़ाइल' })).toBeInTheDocument();
    expect(screen.getByText('AI गोपनीयता और सहमति')).toBeInTheDocument();
    expect(screen.getByText('कोई पारिवारिक प्राथमिकता सहेजी नहीं गई')).toBeInTheDocument();
    expect(screen.getByLabelText('प्रोफ़ाइल संग्रहण')).toHaveValue('local');
    expect(screen.getByRole('option', { name: 'केवल इस सत्र के लिए' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'सहेजी गई प्रोफ़ाइल मिटाएँ' }));
    expect(
      screen.getByText('सभी सहेजी गई पारिवारिक प्राथमिकताएँ मिटाएँ?'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'रद्द करें' }));
    fireEvent.click(screen.getByRole('button', { name: 'प्राथमिकता जोड़ें' }));
    fireEvent.change(screen.getByLabelText('वैकल्पिक लेबल'), {
      target: { value: 'Child' },
    });
    fireEvent.change(screen.getByLabelText('आयु समूह (वैकल्पिक)'), {
      target: { value: 'child' },
    });
    fireEvent.click(screen.getByLabelText('श्वसन संवेदनशीलता'));
    fireEvent.click(screen.getByLabelText('हृदय संवेदनशीलता'));
    fireEvent.click(screen.getByRole('button', { name: 'परिवार सदस्य जोड़ें' }));
    expect(await screen.findByText('आयु समूह: बच्चा')).toBeInTheDocument();
    expect(screen.getByText('प्राथमिकताएँ इस डिवाइस पर सहेजी गईं।')).toBeInTheDocument();
    expect(screen.getByText('श्वसन संवेदनशीलता')).toBeInTheDocument();
    expect(screen.getByText('हृदय संवेदनशीलता')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Child संपादित करें' }));
    expect(screen.getByLabelText('वैकल्पिक लेबल')).toHaveValue('Child');
    expect(screen.getByLabelText('आयु समूह (वैकल्पिक)')).toHaveValue('child');
    expect(screen.getByLabelText('श्वसन संवेदनशीलता')).toBeChecked();
    expect(screen.getByLabelText('हृदय संवेदनशीलता')).toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'रद्द करें' }));

    fireEvent.click(screen.getByRole('button', { name: 'गोपनीयता जानकारी देखें' }));
    expect(
      await screen.findByRole('dialog', { name: 'आपकी पारिवारिक प्राथमिकताएँ और AI' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'AI के लिए अनुमति दें' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'केवल AQI उपयोग करें (प्रोफ़ाइल साझा न करें)' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'बंद करें' }));

    fireEvent.change(screen.getByRole('combobox', { name: 'भाषा चुनें' }), {
      target: { value: 'en' },
    });
    expect(screen.getByRole('heading', { name: 'Family Profile' })).toBeInTheDocument();
    expect(screen.getByText('Age group: Child')).toBeInTheDocument();
    expect(screen.getByText('Respiratory sensitivity')).toBeInTheDocument();
    expect(screen.getByText('Heart sensitivity')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Select language' })).toHaveValue('en');
    fireEvent.click(screen.getByRole('button', { name: 'Review privacy information' }));
    expect(
      await screen.findByRole('dialog', { name: 'Your family preferences and AI' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Allow for AI' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(screen.getByRole('button', { name: 'Dashboard' }));
    expect(screen.getByLabelText('Search Indian city or town')).toBeInTheDocument();
    expect(screen.getByText('Modelled Pollutant Concentrations')).toBeInTheDocument();
  }, 10_000);

  it('never substitutes similar-name places when no exact match exists and discloses missing exact match', async () => {
    const aqiUrlsRequested: string[] = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith('/api/cities?q=New')) {
        return new Response(JSON.stringify(SAMPLE_DELHI_CITY), { status: 200 });
      }
      if (url.startsWith('/api/cities?q=Motihari')) {
        return new Response(JSON.stringify(MOTIHARI_NO_EXACT_ONLY_SIMILAR), { status: 200 });
      }
      if (url.startsWith('/api/aqi')) {
        aqiUrlsRequested.push(url);
        return new Response(
          JSON.stringify(
            makeAqiReport({
              name: 'New Delhi',
              state: 'National Capital Territory of Delhi',
              district: 'New Delhi',
              subdistrict: 'Chanakya Puri',
              locationSource: 'Open-Meteo Geocoding API (GeoNames)',
              lat: 28.62137,
              lon: 77.2148,
            }),
          ),
          { status: 200 },
        );
      }
      return new Response('{}', { status: 404 });
    });

    render(<App />);
    await waitFor(() => expect(screen.getByText('205')).toBeInTheDocument());
    const initialAqiCount = aqiUrlsRequested.length;

    fireEvent.change(screen.getByRole('combobox', { name: 'Select language' }), {
      target: { value: 'hi' },
    });
    const input = screen.getByLabelText('भारतीय शहर या कस्बा खोजें');
    fireEvent.change(input, { target: { value: 'Motihari' } });
    fireEvent.click(screen.getByRole('button', { name: 'खोजें' }));

    await waitFor(() => {
      expect(
        screen.getByText('जुड़े जियोकोडिंग स्रोत में सटीक स्थान नहीं मिला।'),
      ).toBeInTheDocument();
    });

    expect(
      screen.getByText('समान नाम वाले स्थान — अनुरोधित शहर नहीं।'),
    ).toBeInTheDocument();
    expect(screen.getByText('Pashchim Champaran')).toBeInTheDocument();
    expect(screen.getByText('Narkatiaganj')).toBeInTheDocument();
    expect(screen.getByText('PPL')).toBeInTheDocument();
    expect(screen.queryByText('Ambiguous')).not.toBeInTheDocument();
    // Must NOT fetch AQI for unrelated settlement automatically
    expect(aqiUrlsRequested).toHaveLength(initialAqiCount);
  });

  it('binds AQI location label and coordinates strictly to the exact selected city (Motihari & Aurangabad disambiguation)', async () => {
    const requestedAqiParams: URLSearchParams[] = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith('/api/cities?q=New')) {
        return new Response(JSON.stringify(SAMPLE_DELHI_CITY), { status: 200 });
      }
      if (url.startsWith('/api/cities?q=Motihari')) {
        return new Response(JSON.stringify(MOTIHARI_WITH_EXACT_AND_SIMILAR), { status: 200 });
      }
      if (url.startsWith('/api/cities?q=Aurangabad')) {
        return new Response(JSON.stringify(DUPLICATE_AURANGABAD_RESPONSE), { status: 200 });
      }
      if (url.startsWith('/api/aqi')) {
        const parsed = new URL(url, 'http://localhost');
        requestedAqiParams.push(parsed.searchParams);
        return new Response(
          JSON.stringify(
            makeAqiReport({
              locationId: parsed.searchParams.get('locationId'),
              name: parsed.searchParams.get('name') ?? 'Unknown',
              state: parsed.searchParams.get('state'),
              district: parsed.searchParams.get('district'),
              subdistrict: parsed.searchParams.get('subdistrict'),
              locationSource: parsed.searchParams.get('locationSource'),
              lat: Number(parsed.searchParams.get('lat')),
              lon: Number(parsed.searchParams.get('lon')),
            }),
          ),
          { status: 200 },
        );
      }
      return new Response('{}', { status: 404 });
    });

    render(<App />);
    await waitFor(() => expect(screen.getByText('205')).toBeInTheDocument());

    // Search Motihari (1 exact Nominatim match + 1 similar Open-Meteo hamlet)
    fireEvent.change(screen.getByLabelText('Search Indian city or town'), {
      target: { value: 'Motihari' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Motihari.*East Champaran.*Bihar/i })).toBeInTheDocument();
    });
    const lastMotihariParams = requestedAqiParams[requestedAqiParams.length - 1];
    expect(lastMotihariParams.get('locationId')).toBe('osm:242491597');
    expect(lastMotihariParams.get('name')).toBe('Motihari');
    expect(lastMotihariParams.get('state')).toBe('Bihar');
    expect(lastMotihariParams.get('district')).toBe('East Champaran');
    expect(lastMotihariParams.get('subdistrict')).toBe('Motihari');
    expect(lastMotihariParams.get('locationSource')).toBe('OpenStreetMap Nominatim');

    const disclosureBanner = screen.getByLabelText('Location and data source disclosure');
    expect(within(disclosureBanner).getByText(/26\.6507°N, 84\.9115°E/)).toBeInTheDocument();
    expect(within(disclosureBanner).getByText(/OpenStreetMap Nominatim/)).toBeInTheDocument();
    expect(within(disclosureBanner).getByText('osm:242491597')).toBeInTheDocument();
    expect(screen.getByText('Similar-name places — not the requested city.')).toBeInTheDocument();

    // Search duplicate Aurangabad — must NOT auto-select until clicked
    fireEvent.change(screen.getByLabelText('Search Indian city or town'), {
      target: { value: 'Aurangabad' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));

    await waitFor(() => {
      expect(screen.getByText(/Multiple matching locations found/i)).toBeInTheDocument();
    });
    // Dashboard header must STILL show Motihari until user picks one Aurangabad
    expect(screen.getByRole('heading', { name: /Motihari.*East Champaran.*Bihar/i })).toBeInTheDocument();

    // Pick Aurangābād, Bihar explicitly
    fireEvent.click(screen.getByRole('button', { name: /Aurangābād/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Aurangābād.*Aurangabad.*Bihar/i })).toBeInTheDocument();
    });
    const updatedDisclosureBanner = screen.getByLabelText('Location and data source disclosure');
    expect(within(updatedDisclosureBanner).getByText(/24\.7520°N, 84\.3742°E/)).toBeInTheDocument();
  });

  it('uses centered full-width responsive container alignment across desktop and mobile viewports', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith('/api/cities')) {
        return new Response(JSON.stringify(SAMPLE_DELHI_CITY), { status: 200 });
      }
      return new Response(
        JSON.stringify(
          makeAqiReport({
            locationId: 'om:1261481',
            name: 'New Delhi',
            state: 'National Capital Territory of Delhi',
            district: 'New Delhi',
            subdistrict: 'Chanakya Puri',
            locationSource: 'Open-Meteo Geocoding API (GeoNames)',
            lat: 28.62137,
            lon: 77.2148,
          }),
        ),
        { status: 200 },
      );
    });

    for (const width of [375, 768, 1136, 1366, 1440, 1920]) {
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: width,
      });

      const { unmount } = render(<App />);
      await waitFor(() => expect(screen.getByText('205')).toBeInTheDocument());

      const main = screen.getByRole('main');
      const headerInner = screen.getByRole('banner').firstElementChild;
      const summarySection = screen.getByLabelText('Air quality index summary');
      const forecastSvg = screen.getByRole('img', { name: /24-Hour Hourly Model Forecast/i });

      expect(main).toHaveClass('mx-auto', 'w-full', 'max-w-screen-2xl');
      expect(headerInner).toHaveClass('mx-auto', 'w-full', 'max-w-screen-2xl');
      expect(summarySection).toHaveClass('grid', 'w-full', 'md:grid-cols-2', 'lg:grid-cols-3');
      expect(forecastSvg).toHaveClass('w-full', 'h-auto');
      expect(forecastSvg).not.toHaveClass('min-w-[540px]');

      unmount();
    }
  });

  it('keeps GPS coordinates explicitly separated and handles denied permission cleanly', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith('/api/cities')) {
        return new Response(JSON.stringify(SAMPLE_DELHI_CITY), { status: 200 });
      }
      return new Response(
        JSON.stringify(
          makeAqiReport({
            name: 'New Delhi',
            state: 'National Capital Territory of Delhi',
            district: 'New Delhi',
            subdistrict: 'Chanakya Puri',
            locationSource: 'Open-Meteo Geocoding API (GeoNames)',
            lat: 28.62137,
            lon: 77.2148,
          }),
        ),
        { status: 200 },
      );
    });

    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (_ok: PositionCallback, err: PositionErrorCallback) =>
          err({ code: 1, message: 'Denied' } as GeolocationPositionError),
      },
    });

    render(<App />);
    await waitFor(() => expect(screen.getByText('205')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /Use My GPS Coordinates/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Location permission denied/i);
  });

  it('clears stale AQI data and metadata when switching sequentially between New Delhi, Motihari, and Bengaluru', async () => {
    const BENGALURU_CITY = {
      query: 'Bengaluru',
      countryFilter: 'IN',
      exactMatchFound: true,
      statusMessage: null,
      sources: ['Open-Meteo Geocoding API (GeoNames)'],
      attributions: ['Open-Meteo'],
      exactMatches: [
        {
          id: 'om:1277333',
          name: 'Bengaluru',
          state: 'Karnataka',
          district: 'Bengaluru Urban',
          subdistrict: null,
          countryCode: 'IN',
          latitude: 12.97194,
          longitude: 77.59369,
          timezone: 'Asia/Kolkata',
          population: 8495492,
          featureCode: 'PPLA',
          source: 'Open-Meteo Geocoding API (GeoNames)',
          attribution: 'Open-Meteo',
          matchType: 'exact',
          ambiguous: false,
        },
      ],
      similarMatches: [],
      results: [],
    };

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith('/api/cities?q=New')) {
        return new Response(JSON.stringify(SAMPLE_DELHI_CITY), { status: 200 });
      }
      if (url.startsWith('/api/cities?q=Motihari')) {
        return new Response(JSON.stringify(MOTIHARI_WITH_EXACT_AND_SIMILAR), { status: 200 });
      }
      if (url.startsWith('/api/cities?q=Bengaluru')) {
        return new Response(JSON.stringify(BENGALURU_CITY), { status: 200 });
      }
      if (url.startsWith('/api/aqi')) {
        const parsed = new URL(url, 'http://localhost');
        const cityName = parsed.searchParams.get('name') ?? '';
        const aqiMap: Record<string, { us: number; eu: number; pm25: number; ts: string }> = {
          'New Delhi': { us: 209, eu: 93, pm25: 150.9, ts: '2026-11-27T12:30' },
          Motihari: { us: 197, eu: 99, pm25: 121.4, ts: '2026-11-27T12:45' },
          Bengaluru: { us: 55, eu: 35, pm25: 14.2, ts: '2026-11-27T13:00' },
        };
        const metrics = aqiMap[cityName] ?? { us: 10, eu: 10, pm25: 5, ts: '2026-11-27T12:00' };
        const base = makeAqiReport({
          locationId: parsed.searchParams.get('locationId'),
          name: cityName,
          state: parsed.searchParams.get('state'),
          district: parsed.searchParams.get('district'),
          subdistrict: parsed.searchParams.get('subdistrict'),
          locationSource: parsed.searchParams.get('locationSource'),
          lat: Number(parsed.searchParams.get('lat')),
          lon: Number(parsed.searchParams.get('lon')),
        });
        base.metadata.timestamp = metrics.ts;
        base.indices.usAqi.value = metrics.us;
        base.indices.europeanAqi.value = metrics.eu;
        base.pollutants[0].value = metrics.pm25;
        return new Response(JSON.stringify(base), { status: 200 });
      }
      return new Response('{}', { status: 404 });
    });

    render(<App />);
    await waitFor(() => expect(screen.getByText('209')).toBeInTheDocument());

    // Switch to Motihari
    fireEvent.change(screen.getByLabelText('Search Indian city or town'), {
      target: { value: 'Motihari' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));

    await waitFor(() => expect(screen.getByText('197')).toBeInTheDocument());
    expect(screen.queryByText('209')).not.toBeInTheDocument();
    expect(screen.queryByText('150.9')).not.toBeInTheDocument();
    const motihariBanner = screen.getByLabelText('Location and data source disclosure');
    expect(within(motihariBanner).getByText('osm:242491597')).toBeInTheDocument();
    expect(within(motihariBanner).getByText(/2026-11-27T12:45 \(Asia\/Kolkata\)/)).toBeInTheDocument();

    // Switch to Bengaluru
    fireEvent.change(screen.getByLabelText('Search Indian city or town'), {
      target: { value: 'Bengaluru' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));

    await waitFor(() => expect(screen.getByText('55')).toBeInTheDocument());
    expect(screen.queryByText('197')).not.toBeInTheDocument();
    expect(screen.queryByText('121.4')).not.toBeInTheDocument();
    const bengaluruBanner = screen.getByLabelText('Location and data source disclosure');
    expect(within(bengaluruBanner).getByRole('heading', { name: /Bengaluru, Bengaluru Urban, Karnataka/i })).toBeInTheDocument();
    expect(within(bengaluruBanner).getByText('om:1277333')).toBeInTheDocument();
    expect(within(bengaluruBanner).queryByText('osm:242491597')).not.toBeInTheDocument();
    expect(within(bengaluruBanner).getByText(/2026-11-27T13:00 \(Asia\/Kolkata\)/)).toBeInTheDocument();
  });
});
