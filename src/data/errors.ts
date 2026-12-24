export class Notice extends Error {}
export class SessionChanged extends Notice {}

export class Changed extends Notice {
  constructor() {
    super('No se guardó el cambio. La actividad cambió, dejó de estar disponible o ya no tienes permiso.');
  }
}
