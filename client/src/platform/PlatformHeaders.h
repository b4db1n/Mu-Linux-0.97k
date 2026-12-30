#pragma once
#include "platform/CompilerCompat.h"

// Único selector de cabeceras nativas para el código compartido.
#ifdef _WIN32
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <winsock2.h>
#include <ws2tcpip.h>
#include <windows.h>
#include <mmsystem.h>
#include <dsound.h>
#ifdef _DEBUG
#define _CRTDBG_MAP_ALLOC
#endif
#else
#include "platform/Posix/WinTypes.h"
#endif
