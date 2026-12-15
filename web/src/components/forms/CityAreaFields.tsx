'use client';

import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api/client';
import { interpolate, localName } from '@/lib/i18n/format';
import { useI18n } from '@/lib/i18n/I18nProvider';
import type { Location } from '@/types/api';

type Props = { cities: Location[]; city?: string; area?: string; showArea?: boolean; radius?: string; radiusOptions?: number[] };

export function CityAreaFields({ cities, city = '', area = '', showArea = true, radius = '', radiusOptions }: Props) {
  const { locale, dict } = useI18n();
  const [cityValue, setCityValue] = useState(city);
  const [areaValue, setAreaValue] = useState(area);
  const [radiusValue, setRadiusValue] = useState(radius);
  const [areas, setAreas] = useState<{ cityId: string; items: Location[] } | null>(null);
  const cityId = cities.find((c) => c.slug === cityValue)?.id ?? '';

  useEffect(() => {
    if (!showArea || !cityId) return;
    const controller = new AbortController();
    apiRequest<Location[]>(`/locations?type=area&parent=${cityId}`, { signal: controller.signal })
      .then(({ data }) => setAreas({ cityId, items: data }))
      .catch(() => {});
    return () => controller.abort();
  }, [cityId, showArea]);

  const areaItems = areas && areas.cityId === cityId ? areas.items : [];

  return (
    <>
      <label className="field">
        {dict.jobs.city}
        <select
          className="select"
          name="city"
          value={cityValue}
          onChange={(e) => {
            setCityValue(e.target.value);
            setAreaValue('');
          }}
        >
          <option value="">{dict.jobs.anyCity}</option>
          {cities.map((c) => (
            <option key={c.id} value={c.slug}>{localName(c.name, locale)}</option>
          ))}
        </select>
      </label>
      {showArea && (
        <label className="field">
          {dict.jobs.area}
          <select className="select" name="area" value={areaValue} onChange={(e) => setAreaValue(e.target.value)} disabled={!cityId}>
            <option value="">{dict.jobs.anyArea}</option>
            {areaItems.map((a) => (
              <option key={a.id} value={a.slug}>{localName(a.name, locale)}</option>
            ))}
            {areaValue && !areaItems.some((a) => a.slug === areaValue) && <option value={areaValue}>{areaValue.replace(/-/g, ' ')}</option>}
          </select>
        </label>
      )}
      {showArea && radiusOptions && (
        <label className="field">
          {dict.jobs.nearby}
          <select className="select" name="radiusKm" value={areaValue ? radiusValue : ''} onChange={(e) => setRadiusValue(e.target.value)} disabled={!areaValue}>
            <option value="">{dict.jobs.radiusExact}</option>
            {radiusOptions.map((km) => (
              <option key={km} value={km}>{interpolate(dict.jobs.radiusKm, { km })}</option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}
