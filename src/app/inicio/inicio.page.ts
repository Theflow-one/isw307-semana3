import { Component, AfterViewInit, ViewChild, ElementRef } from '@angular/core';
import { GestureController, ActionSheetController } from '@ionic/angular';

@Component({
  selector: 'app-inicio',
  templateUrl: './inicio.page.html',
  styleUrls: ['./inicio.page.scss'],
  standalone: false
})
export class InicioPage implements AfterViewInit {
  @ViewChild('longPressCard', { read: ElementRef }) longPressCard!: ElementRef;
  @ViewChild('pinchImage', { read: ElementRef }) pinchImage!: ElementRef;

  private pressTimer: any;
  private currentScale = 1;

  tareas = [
    { id: 1, titulo: 'Diseñar pantallas Semana 2', descripcion: 'Completado en Figma' },
    { id: 2, titulo: 'Implementar gestos Ionic', descripcion: 'Desliza para eliminar' },
    { id: 3, titulo: 'Grabar video de demostración', descripcion: 'Máximo 2 minutos' }
  ];

  constructor(
    private gestureCtrl: GestureController,
    private actionSheetCtrl: ActionSheetController
  ) {}

  ngAfterViewInit() {
    const pressGesture = this.gestureCtrl.create({
      el: this.longPressCard.nativeElement,
      threshold: 0,
      gestureName: 'long-press',
      onStart: () => {
        this.pressTimer = setTimeout(() => {
          this.mostrarMenuContextual();
        }, 800);
      },
      onEnd: () => {
        clearTimeout(this.pressTimer);
      }
    });
    pressGesture.enable();

    const imgEl = this.pinchImage.nativeElement;
    const pinchGesture = this.gestureCtrl.create({
      el: imgEl,
      gestureName: 'pinch-zoom',
      onMove: (ev: any) => {
        if (ev.scale) {
          const scale = Math.max(1, Math.min(ev.scale, 4));
          imgEl.style.transform = `scale(${scale})`;
        }
      }
    });
    pinchGesture.enable();

    imgEl.addEventListener('dblclick', () => {
      this.currentScale = this.currentScale === 1 ? 2 : 1;
      imgEl.style.transform = `scale(${this.currentScale})`;
    });
  }

  eliminar(id: number) {
    this.tareas = this.tareas.filter(t => t.id !== id);
  }

  refrescar(event: any) {
    setTimeout(() => {
      this.tareas.unshift({
        id: Date.now(),
        titulo: 'Nueva tarea sincronizada',
        descripcion: 'Actualizada mediante Pull-to-Refresh'
      });
      event.target.complete();
    }, 1200);
  }

  async mostrarMenuContextual() {
    const actionSheet = await this.actionSheetCtrl.create({
      header: 'Opciones de Tarjeta (Long-Press)',
      buttons: [
        { text: 'Compartir', icon: 'share-social', handler: () => console.log('Compartido') },
        { text: 'Duplicar', icon: 'copy', handler: () => this.agregarRapido() },
        { text: 'Cancelar', icon: 'close', role: 'cancel' }
      ]
    });
    await actionSheet.present();
  }

  agregarRapido() {
    this.tareas.push({
      id: Date.now(),
      titulo: 'Tarea agregada desde FAB',
      descripcion: 'Creada con botón flotante'
    });
  }
}
