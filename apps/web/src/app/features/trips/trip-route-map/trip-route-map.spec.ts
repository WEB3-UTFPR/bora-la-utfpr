import { TestBed } from '@angular/core/testing';
import { TripRouteMap } from './trip-route-map';

const leafletMock = vi.hoisted(() => {
  const mapInstance = {
    fitBounds: vi.fn(),
    remove: vi.fn(),
  };
  const layer = { addTo: vi.fn() };
  const line = { addTo: vi.fn(), getBounds: vi.fn(() => 'route-bounds') };
  layer.addTo.mockReturnValue(layer);
  line.addTo.mockReturnValue(line);
  return {
    mapInstance,
    layer,
    line,
    map: vi.fn(() => mapInstance),
    tileLayer: vi.fn(() => layer),
    polyline: vi.fn(() => line),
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
    leafletMock.layer.addTo.mockReturnValue(leafletMock.layer);
    leafletMock.line.addTo.mockReturnValue(leafletMock.line);
    leafletMock.map.mockReturnValue(leafletMock.mapInstance);
    leafletMock.tileLayer.mockReturnValue(leafletMock.layer);
    leafletMock.polyline.mockReturnValue(leafletMock.line);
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
