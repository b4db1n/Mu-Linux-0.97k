#pragma once

#include "User.h"
#include "ResetTableMath.h"

static_assert(MAX_ACCOUNT_LEVEL == RESET_TABLE_ACCOUNT_LEVELS, "ResetTableMath account levels");

class CResetTable
{
public:

	CResetTable();

	~CResetTable();

	void Load(const char* path);

	int GetResetLevel(LPOBJ lpObj);

	int GetResetMoney(LPOBJ lpObj);

	int GetResetPoint(LPOBJ lpObj);

private:

	std::vector<RESET_TABLE_INFO> m_ResetTableInfo;
};

extern CResetTable gResetTable;
