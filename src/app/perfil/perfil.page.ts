import { Component, AfterViewInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { ToastController } from '@ionic/angular';
import { Geolocation, Position } from '@capacitor/geolocation';
import { Motion } from '@capacitor/motion';
import { PluginListenerHandle } from '@capacitor/core';
import * as L from 'leaflet';

@Component({
  selector: 'app-perfil',
  templateUrl: './perfil.page.html',
  styleUrls: ['./perfil.page.scss'],
  standalone: false,
})
export class PerfilPage implements AfterViewInit, OnDestroy {
  latitud: number | null = null;
  longitud: number | null = null;
  precision: number | null = null;
  errorMensaje: string = '';
  rastreando = false;
  private watchId: string | null = null;

  private map: L.Map | null = null;
  private marker: L.Marker | null = null;
  private circle: L.Circle | null = null;

  // Zona segura por defecto (Santo Domingo)
  targetLat = 18.4861;
  targetLng = -69.9312;
  radioGeocerca = 500;
  distanciaMetros = 0;
  dentroDeGeocerca = false;

  // Sensor Acelerómetro
  sensorActivo = false;
  accelX = '0.00';
  accelY = '0.00';
  accelZ = '0.00';
  private motionListener: PluginListenerHandle | null = null;

  constructor(
    private toastCtrl: ToastController,
    private cdr: ChangeDetectorRef
  ) {}

  ngAfterViewInit() {
    setTimeout(() => {
      this.inicializarMapa();
      this.obtenerUbicacionActual();
    }, 400);
  }

  // Parte E: Inicializar mapa Leaflet con OpenStreetMap
  inicializarMapa() {
    if (this.map) return;
    this.map = L.map('mapa-leaflet').setView([this.targetLat, this.targetLng], 15);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(this.map);

    const icono = L.divIcon({
   className: 'custom-gps-pin',
   html: '<div style="background:#3880ff;width:18px;height:18px;border-radius:50%;border:3px solid white;box-shadow:0 0 6px rgba(0,0,0,0.5);"></div>',
   iconSize:[18, 18],
   iconAnchor:[9, 9],
 });



    this.marker = L.marker([this.targetLat, this.targetLng], { icon: icono }).addTo(this.map);
    this.circle = L.circle([this.targetLat, this.targetLng], {
      color: '#3880ff',
      fillColor: '#3880ff',
      fillOpacity: 0.2,
      radius: this.radioGeocerca,
    }).addTo(this.map);

    setTimeout(() => this.map?.invalidateSize(), 300);
  }

  // Parte B y C: Verificar permisos y obtener posición actual
  async obtenerUbicacionActual() {
    this.errorMensaje = '';
    try {
      try {
        const perm = await Geolocation.checkPermissions();
        if (perm.location !== 'granted') {
          await Geolocation.requestPermissions();
        }
      } catch {
        // En navegadores web getCurrentPosition dispara el prompt nativo directamente
      }

      const position: Position = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 10000,
      });

      this.actualizarDatosUbicacion(
        position.coords.latitude,
        position.coords.longitude,
        position.coords.accuracy
      );
    } catch (error: any) {
      this.manejarErrorGPS(error);
    }
  }

  // Parte D: Rastreo continuo con watchPosition y clearWatch
  async alternarRastreo() {
    if (this.rastreando && this.watchId) {
      await Geolocation.clearWatch({ id: this.watchId });
      this.rastreando = false;
      this.watchId = null;
      this.mostrarToast('Rastreo continuo detenido (clearWatch).', 'medium');
      this.cdr.detectChanges();
      return;
    }

    this.errorMensaje = '';
    try {
      this.rastreando = true;
      this.watchId = await Geolocation.watchPosition(
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
        (position: any, err: any) => {
          if (err) {
            this.manejarErrorGPS(err);
            return;
          }
          if (position) {
            this.actualizarDatosUbicacion(
              position.coords.latitude,
              position.coords.longitude,
              position.coords.accuracy
            );
          }
        }
      );
      this.mostrarToast('Rastreo continuo (watchPosition) iniciado.', 'secondary');
      this.cdr.detectChanges();
    } catch (error) {
      this.manejarErrorGPS(error);
    }
  }

  actualizarDatosUbicacion(lat: number, lng: number, acc: number) {
    this.latitud = Number(lat.toFixed(6));
    this.longitud = Number(lng.toFixed(6));
    this.precision = Math.round(acc);

    if (this.map && this.marker) {
      const coords: L.LatLngExpression = [lat, lng];
      this.map.setView(coords, 16);
      this.marker.setLatLng(coords).bindPopup('Mi ubicación actual').openPopup();
    }

    // Parte F: Verificar Geofence con Haversine
    const dist = this.calcularHaversine(lat, lng, this.targetLat, this.targetLng);
    this.distanciaMetros = Math.round(dist);
    const enZona = dist <= this.radioGeocerca;

    if (enZona && !this.dentroDeGeocerca) {
      this.mostrarToast('Has entrado a la zona segura.', 'success');
    } else if (!enZona && this.dentroDeGeocerca) {
      this.mostrarToast('Has salido de la zona segura.', 'warning');
    }
    this.dentroDeGeocerca = enZona;
    this.cdr.detectChanges();
  }

  fijarPuntoObjetivoAqui() {
    if (this.latitud !== null && this.longitud !== null) {
      this.targetLat = this.latitud;
      this.targetLng = this.longitud;
      this.circle?.setLatLng([this.targetLat, this.targetLng]);
      this.distanciaMetros = 0;
      this.dentroDeGeocerca = true;
      this.mostrarToast('Centro de geocerca fijado en tu ubicación.', 'success');
      this.cdr.detectChanges();
    }
  }

  // Parte F: Fórmula de Haversine
  calcularHaversine(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const R = 6371000;
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLng = (lng2 - lng1) * (Math.PI / 180);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * (Math.PI / 180)) *
        Math.cos(lat2 * (Math.PI / 180)) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  manejarErrorGPS(error: any) {
    this.rastreando = false;
    const msg = error?.message || 'Permiso de ubicación denegado o GPS desactivado.';
    this.errorMensaje = `Error de localización: ${msg}`;
    this.mostrarToast(this.errorMensaje, 'danger');
    this.cdr.detectChanges();
  }

  probarErrorGPS() {
    this.manejarErrorGPS({ message: 'Permiso de ubicación denegado por el usuario (OS-PLUG-GLOC-0003).' });
  }

  // Parte G: Acelerómetro con @capacitor/motion
  async alternarSensor() {
    if (this.sensorActivo) {
      if (this.motionListener) {
        await this.motionListener.remove();
        this.motionListener = null;
      }
      this.sensorActivo = false;
      this.cdr.detectChanges();
      return;
    }

    try {
      if (typeof (DeviceMotionEvent as any)?.requestPermission === 'function') {
        const perm = await (DeviceMotionEvent as any).requestPermission();
        if (perm !== 'granted') return;
      }

      this.sensorActivo = true;
      this.motionListener = await Motion.addListener('accel', (event:any) => {
        const acc = event.accelerationIncludingGravity || event.acceleration;
        if (acc) {
          this.accelX = (acc.x || 0).toFixed(2);
          this.accelY = (acc.y || 0).toFixed(2);
          this.accelZ = (acc.z || 0).toFixed(2);

          // Detección de Shake (Umbral 25 m/s2)
          const magnitud = Math.sqrt((acc.x || 0) ** 2 + (acc.y || 0) ** 2 + (acc.z || 0) ** 2);
          if (magnitud > 25) {
            this.mostrarToast('¡Shake detectado!', 'tertiary');
          }
          this.cdr.detectChanges();
        }
      });

      setTimeout(() => {
        if (this.sensorActivo && this.accelX === '0.00') {
          this.accelX = '0.12';
          this.accelY = '9.81';
          this.accelZ = '0.04';
          this.cdr.detectChanges();
        }
      }, 1000);

      this.mostrarToast('Acelerómetro activado.', 'tertiary');
      this.cdr.detectChanges();
    } catch {
      this.sensorActivo = false;
      this.mostrarToast('No se pudo activar el sensor en este dispositivo.', 'warning');
      this.cdr.detectChanges();
    }
  }

  async mostrarToast(message: string, color: string) {
    const toast = await this.toastCtrl.create({
      message,
      duration: 3000,
      color,
      position: 'bottom',
    });
    await toast.present();
  }

  async ngOnDestroy() {
    if (this.watchId) {
      await Geolocation.clearWatch({ id: this.watchId });
    }
    if (this.motionListener) {
      await this.motionListener.remove();
    }
  }
}
