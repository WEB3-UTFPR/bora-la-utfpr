import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { map, Map as LeafletMap, polyline, tileLayer } from 'leaflet';

/** Camada pública do OpenStreetMap (docs/architecture.md §2). */
export const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

/** Só desenha a rota recebida; os dados vêm da página pelo Service. */
@Component({
  selector: 'app-trip-route-map',
  template: `<div
    #mapContainer
    class="trip-route-map"
    role="region"
    aria-label="Trajeto da carona no mapa"
  ></div>`,
})
export class TripRouteMap {
  readonly route = input.required<[number, number][]>();
  /** URL da camada de mapa, configurável; padrão é o OpenStreetMap. */
  readonly tileUrl = input<string>(OSM_TILE_URL);

  private readonly mapContainer = viewChild.required<ElementRef<HTMLElement>>('mapContainer');
  private leafletMap: LeafletMap | null = null;

  constructor() {
    afterNextRender(() => {
      const leafletMap = map(this.mapContainer().nativeElement);
      tileLayer(this.tileUrl(), { attribution: OSM_ATTRIBUTION }).addTo(leafletMap);
      const line = polyline(this.route(), { className: 'trip-route-line' }).addTo(leafletMap);
      leafletMap.fitBounds(line.getBounds());
      this.leafletMap = leafletMap;
    });

    inject(DestroyRef).onDestroy(() => this.leafletMap?.remove());
  }
}
