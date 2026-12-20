import { useMemo, useState } from 'react';
import {
  Box,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import type { SelectChangeEvent } from '@mui/material/Select';
import DictionaryDataGrid from './DictionaryDataGrid';

export interface DistributionCount {
  municipality?: string;
  careArea?: string;
  count: number;
}

export interface DatabaseRecord {
  name: string;
  careArea: string;
  connectionStatus: 'available' | 'unavailable';
  collectionCount: number | null;
  documentCount: number | null;
  medicalRecordCount: number | null;
  uniqueCustomerCount: number | null;
  registeredCustomerCount: number | null;
  dataSizeBytes: number | null;
  storageSizeBytes: number | null;
  indexSizeBytes: number | null;
  responseTimeMs: number | null;
  municipalityDistribution: DistributionCount[] | null;
  careAreaDistribution: DistributionCount[] | null;
  userCountByRole: Array<{ role: string; count: number | null }> | null;
  mostRecentDocumentModification: string | null;
  unavailableMetrics: string[];
  notApplicableMetrics: string[];
}

interface DataBaseSelectorProps {
  records: DatabaseRecord[];
}

export default function DataBaseSelector({ records }: DataBaseSelectorProps) {
  const [database, setDatabase] = useState('all');
  const [careArea, setCareArea] = useState('all');
  const [search, setSearch] = useState('');
  const careAreas = useMemo(
    () => [...new Set(records.flatMap((record) => (
      record.careAreaDistribution?.map((area) => area.careArea ?? 'Unknown') ?? []
    )))].sort(),
    [records],
  );
  const databases = useMemo(
    () => [...new Set(records.map((record) => record.name))],
    [records],
  );

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return records.filter((record) => {
      const matchesDatabase = database === 'all' || record.name === database;
      const matchesCareArea = careArea === 'all'
        || (record.careAreaDistribution ?? []).some((area) => area.careArea === careArea);
      const matchesSearch = !query
        || record.name.toLowerCase().includes(query)
        || record.careArea.toLowerCase().includes(query)
        || (record.careAreaDistribution ?? []).some((area) => (
          (area.careArea ?? '').toLowerCase().includes(query)
        ))
      return matchesDatabase && matchesCareArea && matchesSearch;
    });
  }, [careArea, database, records, search]);

  const municipalityRows = useMemo(() => {
    const counts = new Map<string, number>();
    for (const record of filteredRows) {
      for (const municipality of record.municipalityDistribution ?? []) {
        const name = municipality.municipality ?? 'Unknown';
        counts.set(name, (counts.get(name) ?? 0) + municipality.count);
      }
    }
    return [...counts.entries()]
      .filter(([name]) => !search.trim() || name.toLowerCase().includes(search.trim().toLowerCase()))
      .sort((a, b) => a[0].localeCompare(b[0]));
  }, [filteredRows, search]);

  const careAreaRows = useMemo(() => {
    const counts = new Map<string, number>();
    for (const record of filteredRows) {
      for (const area of record.careAreaDistribution ?? []) {
        const name = area.careArea ?? 'Unknown';
        counts.set(name, (counts.get(name) ?? 0) + area.count);
      }
    }
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [filteredRows]);

  function handleDatabaseChange(event: SelectChangeEvent) {
    setDatabase(event.target.value);
  }

  function handleCareAreaChange(event: SelectChangeEvent) {
    setCareArea(event.target.value);
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, width: '100%' }}>
      <Paper variant="outlined" sx={{ p: 2, minWidth: 0, width: '100%', boxSizing: 'border-box' }}>
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 2,
            mb: 2,
          }}
        >
          <FormControl size="small" sx={{ minWidth: 200, flex: { xs: '1 1 100%', sm: '0 1 200px' } }}>
            <InputLabel id="database-selection-label">Logical database</InputLabel>
            <Select
              labelId="database-selection-label"
              value={database}
              label="Logical database"
              onChange={handleDatabaseChange}
            >
              <MenuItem value="all">All databases</MenuItem>
              {databases.map((name) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 200, flex: { xs: '1 1 100%', sm: '0 1 200px' } }}>
            <InputLabel id="care-area-selection-label">Healthcare region</InputLabel>
            <Select
              labelId="care-area-selection-label"
              value={careArea}
              label="Healthcare region"
              onChange={handleCareAreaChange}
            >
              <MenuItem value="all">All healthcare regions</MenuItem>
              {careAreas.map((area) => <MenuItem key={area} value={area}>{area}</MenuItem>)}
            </Select>
          </FormControl>
          <TextField
            size="small"
            label="Search databases, regions or municipalities"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            sx={{ flex: '1 1 220px', minWidth: { xs: '100%', sm: 220 } }}
          />
        </Box>
        <Typography variant="h6" sx={{ mb: 1, fontWeight: 700 }}>Database overview</Typography>
        <DictionaryDataGrid rows={filteredRows} />
      </Paper>

      <Paper variant="outlined" sx={{ p: 2, minWidth: 0, width: '100%', boxSizing: 'border-box' }}>
        <Typography variant="h6" sx={{ mb: 1, fontWeight: 700 }}>Medical record distribution</Typography>
        {careAreaRows.length === 0 && municipalityRows.length === 0 ? (
          <Typography color="text.secondary">No regional distribution data is available for this filter.</Typography>
        ) : (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' }, gap: 2, minWidth: 0 }}>
            <TableContainer sx={{ width: '100%', minWidth: 0, overflowX: 'auto' }}>
              <Table size="small" aria-label="Medical record distribution by care area" sx={{ width: '100%', minWidth: 0, tableLayout: 'fixed' }}>
                <TableHead><TableRow><TableCell>Care area</TableCell><TableCell align="right" sx={{ width: 88 }}>Records</TableCell></TableRow></TableHead>
                <TableBody>
                  {careAreaRows.map(([area, count]) => (
                    <TableRow key={area}><TableCell>{area}</TableCell><TableCell align="right" sx={{ width: 88 }}>{count.toLocaleString()}</TableCell></TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
            <TableContainer sx={{ maxHeight: 320, width: '100%', minWidth: 0, overflowX: 'auto' }}>
              <Table size="small" stickyHeader aria-label="Medical record distribution by municipality" sx={{ width: '100%', minWidth: 0, tableLayout: 'fixed' }}>
                <TableHead><TableRow><TableCell>Municipality</TableCell><TableCell align="right" sx={{ width: 88 }}>Records</TableCell></TableRow></TableHead>
                <TableBody>
                  {municipalityRows.map(([municipality, count]) => (
                    <TableRow key={municipality}><TableCell>{municipality}</TableCell><TableCell align="right" sx={{ width: 88 }}>{count.toLocaleString()}</TableCell></TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        )}
      </Paper>
    </Box>
  );
}
