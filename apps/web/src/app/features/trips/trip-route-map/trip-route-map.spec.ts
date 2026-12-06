import { TestBed } from '@angular/core/testing';
import { TripRouteMap } from './trip-route-map';

/*
 * O builder do Angular roda o Vitest com `isolate: false`: os arquivos de teste
 * compartilham o cache de módulos e o `TripRouteMap` fica ligado ao mock de
 * `leaflet` do primeiro arquivo que o carregar. Por isso este mock é único e
 * guardado em `globalThis` (mesma chave em trip-route-map.spec.ts e
 * trip-detail-page.spec.ts), para a ordem dos arquivos não mudar o resultado.
 */
const leafletMock = vi.hoisted(() => {
  const registry = globalThis as Record<symbol, unknown>;
  const key = Symbol.for('bora-la-utfpr/leaflet-mock');
  if (!registry[key]) {
    const mapInstance = { fitBounds: vi.fn(), remove: vi.fn() };
    const layer: { addTo: ReturnType<typeof vi.fn> } = { addTo: vi.fn(() => layer) };
    const line: { addTo: ReturnType<typeof vi.fn>; getBounds: ReturnType<typeof vi.fn> } = {
      addTo: vi.fn(() => line),
      getBounds: vi.fn(() => 'route-bounds'),
    };
    registry[key] = {
      mapInstance,
      layer,
      line,
      map: vi.fn(() => mapInstance),
      tileLayer: vi.fn(() => layer),
      polyline: vi.fn(() => line),
    };
  }
  return registry[key] as {
    mapInstance: { fitBounds: ReturnType<typeof vi.fn>; remove: ReturnType<typeof vi.fn> };
    layer: { addTo: ReturnType<typeof vi.fn> };
    line: { addTo: ReturnType<typeof vi.fn>; getBounds: ReturnType<typeof vi.fn> };
    map: ReturnType<typeof vi.fn>;
    tileLayer: ReturnType<typeof vi.fn>;
    polyline: ReturnType<typeof vi.fn>;
  };
});

vi.mock('leaflet', () => ({
  map: leafletMock.map,
  tileLayer: leafletMock.tileLayer,
  polyline: leafletMock.polyline,
}));

const ROUTE: [number, number][] = [
  [-25.3935, -51.4562],
  [-25.3874, -51.4932],
];

describe('TripRouteMap', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  async function render(): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(TripRouteMap);
    fixture.componentRef.setInput('route', ROUTE);
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('should draw the route received through the input() on a Leaflet map (CA4)', async () => {
    const host = await render();

    const container = host.querySelector('.trip-route-map');
    expect(container).toBeTruthy();
    expect(leafletMock.map).toHaveBeenCalledWith(container);
    expect(leafletMock.polyline).toHaveBeenCalledWith(ROUTE, expect.anything());
    expect(leafletMock.line.addTo).toHaveBeenCalledWith(leafletMock.mapInstance);
    expect(leafletMock.mapInstance.fitBounds).toHaveBeenCalledWith('route-bounds');
  });

  it('should use the public OpenStreetMap layer with visible attribution (architecture §2)', async () => {
    await render();

    expect(leafletMock.tileLayer).toHaveBeenCalledWith(
      'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      expect.objectContaining({
        attribution: expect.stringContaining('OpenStreetMap'),
      }),
    );
    expect(leafletMock.layer.addTo).toHaveBeenCalledWith(leafletMock.mapInstance);
  });

  it('should accept a configurable tile layer URL', async () => {
    const fixture = TestBed.createComponent(TripRouteMap);
    fixture.componentRef.setInput('route', ROUTE);
    fixture.componentRef.setInput('tileUrl', 'https://tiles.example.org/{z}/{x}/{y}.png');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(leafletMock.tileLayer).toHaveBeenCalledWith(
      'https://tiles.example.org/{z}/{x}/{y}.png',
      expect.objectContaining({ attribution: expect.stringContaining('OpenStreetMap') }),
    );
  });

  it('should remove the Leaflet map when the component is destroyed', async () => {
    const fixture = TestBed.createComponent(TripRouteMap);
    fixture.componentRef.setInput('route', ROUTE);
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.destroy();

    expect(leafletMock.mapInstance.remove).toHaveBeenCalled();
  });
});
