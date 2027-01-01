#pragma once
// MU Helper ligero del cliente: auto-ataque, auto-poción y auto-recogida.
// Apagado por defecto (opt-in); F9 activa o desactiva el master en caliente.
// Config.ini [Helper]:
//   AutoAttack=0 AutoPotion=0 AutoPickup=0 HpPercent=60 MpPercent=50

// Se llama una vez por tick de input desde Player_ProcessInput.
void Helper_Tick();

// Player_InputTick / Pad_Apply lo consulta para forzar el botón de ataque del
// mando (PadControls_Target: solo monstruos Kind==2, con línea de tiro).
bool Helper_AttackHeld();

// Read-only HUD query: valid active monster target slot for the helper's
// auto-attack, or -1 when the helper is off/blocked or has no valid target.
int Helper_ActiveTarget();
