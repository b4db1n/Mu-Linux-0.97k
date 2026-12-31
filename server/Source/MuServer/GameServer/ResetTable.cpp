#include "stdafx.h"
#include "ResetTable.h"
#include "ReadScript.h"
#include "ServerInfo.h"
#include "Util.h"

CResetTable gResetTable;

CResetTable::CResetTable()
{
	this->m_ResetTableInfo.clear();
}

CResetTable::~CResetTable()
{

}

void CResetTable::Load(const char* path)
{
	CReadScript* lpReadScript = new CReadScript;

	if (lpReadScript == NULL)
	{
		ErrorMessageBox(READ_SCRIPT_ALLOC_ERROR, path);

		return;
	}

	if (!lpReadScript->Load(path))
	{
		ErrorMessageBox(READ_SCRIPT_FILE_ERROR, path);

		delete lpReadScript;

		return;
	}

	this->m_ResetTableInfo.clear();

	try
	{
		eTokenResult token;

		while (true)
		{
			token = lpReadScript->GetToken();

			if (token == TOKEN_END || token == TOKEN_END_SECTION)
			{
				break;
			}

			RESET_TABLE_INFO info;

			info.MinReset = lpReadScript->GetNumber();

			info.MaxReset = lpReadScript->GetAsNumber();

			info.Level[0] = lpReadScript->GetAsNumber();

			info.Level[1] = lpReadScript->GetAsNumber();

			info.Level[2] = lpReadScript->GetAsNumber();

			info.Level[3] = lpReadScript->GetAsNumber();

			info.Money[0] = lpReadScript->GetAsNumber();

			info.Money[1] = lpReadScript->GetAsNumber();

			info.Money[2] = lpReadScript->GetAsNumber();

			info.Money[3] = lpReadScript->GetAsNumber();

			info.Point[0] = lpReadScript->GetAsNumber();

			info.Point[1] = lpReadScript->GetAsNumber();

			info.Point[2] = lpReadScript->GetAsNumber();

			info.Point[3] = lpReadScript->GetAsNumber();

			this->m_ResetTableInfo.push_back(info);
		}
	}
	catch (...)
	{
		ErrorMessageBox(lpReadScript->GetError());
	}

	delete lpReadScript;
}

int CResetTable::GetResetLevel(LPOBJ lpObj)
{
	return ResetTableMath::ResolveLevel(this->m_ResetTableInfo, lpObj->Reset, lpObj->AccountLevel,
		gServerInfo.m_CommandResetLevel[lpObj->AccountLevel]);
}

int CResetTable::GetResetMoney(LPOBJ lpObj)
{
	return ResetTableMath::ResolveMoney(this->m_ResetTableInfo, lpObj->Reset, lpObj->AccountLevel,
		gServerInfo.m_CommandResetMoney[lpObj->AccountLevel]);
}

int CResetTable::GetResetPoint(LPOBJ lpObj)
{
	return ResetTableMath::ResolvePoint(this->m_ResetTableInfo, lpObj->Reset, lpObj->AccountLevel,
		gServerInfo.m_CommandResetPoint[lpObj->AccountLevel]);
}
