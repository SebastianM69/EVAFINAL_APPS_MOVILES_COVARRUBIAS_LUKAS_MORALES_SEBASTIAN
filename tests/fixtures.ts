import type { Detail } from '@/data/events';

export const organizer = { id: '40000000-0000-4000-8000-000000000001', organizador: true, nombre: 'Alex' };
export const event: Detail = {
  id: '40000000-0000-4000-8000-000000000002', organizador_id: organizer.id, nombre_organizador: organizer.nombre,
  titulo: 'Introducción a Git', tipo: 'taller', descripcion: 'Versiones para principiantes',
  inicio: '2030-03-15T21:00:00+00:00', fin: '2030-03-15T22:30:00+00:00', zona: 'America/Santiago',
  sede: 'Centro', lugar: 'B-204', aforo: 20, estado: 'publicado', motivo_cancelacion: null,
  version: 2, actualizado_en: '2026-12-21T21:00:00+00:00',
};
