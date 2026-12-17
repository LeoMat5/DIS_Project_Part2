import {
  Box,
  Card,
  CardContent,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import type { DatabaseRecord } from './DataBaseSelector';

interface DictionaryDataGridProps {
  rows: DatabaseRecord[];
}

function metricValue(
  value: number | null,
  metric: string,
  row: DatabaseRecord,
): string {
  if (value === null) {
    return row.notApplicableMetrics.includes(metric) ? 'N/A' : 'Unavailable';
  }
  return value.toLocaleString();
}

function formatBytes(value: number | null, metric: string, row: DatabaseRecord): string {
  if (value === null) return row.notApplicableMetrics.includes(metric) ? 'N/A' : 'Unavailable';
  if (value < 1024) return `${value} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let size = value / 1024;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }
  return `${size.toFixed(1)} ${units[unitIndex]}`;
}

function lastModifiedValue(row: DatabaseRecord): string {
  if (row.mostRecentDocumentModification) {
    return new Date(row.mostRecentDocumentModification).toLocaleString();
  }
  return row.unavailableMetrics.includes('mostRecentDocumentModification')
    ? 'Unavailable'
    : row.connectionStatus === 'available' ? 'No timestamp' : 'Unavailable';
}

export default function DictionaryDataGrid({ rows }: DictionaryDataGridProps) {
  if (rows.length === 0) {
    return (
      <Box sx={{ p: 3, textAlign: 'center' }}>
        <Typography color="text.secondary">No database statistics match this filter.</Typography>
      </Box>
    );
  }

  return (
    <>
      <Box
        sx={{
          display: { xs: 'grid', xl: 'none' },
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(auto-fit, minmax(280px, 1fr))' },
          gap: 1.5,
          minWidth: 0,
        }}
      >
        {rows.map((row) => {
          const metrics = [
            { label: 'Collections', value: metricValue(row.collectionCount, 'collectionCount', row) },
            { label: 'Documents', value: metricValue(row.documentCount, 'documentCount', row) },
            { label: 'Medical records', value: metricValue(row.medicalRecordCount, 'medicalRecordCount', row) },
            { label: 'Unique customers', value: metricValue(row.uniqueCustomerCount, 'uniqueCustomerCount', row) },
            { label: 'Registered customers', value: metricValue(row.registeredCustomerCount, 'registeredCustomerCount', row) },
            { label: 'Data size', value: formatBytes(row.dataSizeBytes, 'dataSizeBytes', row) },
            { label: 'Storage size', value: formatBytes(row.storageSizeBytes, 'storageSizeBytes', row) },
            { label: 'Index size', value: formatBytes(row.indexSizeBytes, 'indexSizeBytes', row) },
            { label: 'Response time', value: row.responseTimeMs === null ? 'Unavailable' : `${row.responseTimeMs} ms` },
            { label: 'Last modified', value: lastModifiedValue(row), fullWidth: true },
          ];

          return (
            <Card key={row.name} variant="outlined" sx={{ minWidth: 0 }}>
              <CardContent>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{row.name}</Typography>
                    <Typography variant="caption" color="text.secondary">{row.careArea}</Typography>
                  </Box>
                  <Chip
                    size="small"
                    color={row.connectionStatus === 'available' ? 'success' : 'error'}
                    label={row.connectionStatus}
                  />
                </Box>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.25, mt: 1.5 }}>
                  {metrics.map((metric) => (
                    <Box key={metric.label} sx={{ minWidth: 0, gridColumn: 'fullWidth' in metric && metric.fullWidth ? '1 / -1' : undefined }}>
                      <Typography variant="caption" color="text.secondary">{metric.label}</Typography>
                      <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{metric.value}</Typography>
                    </Box>
                  ))}
                </Box>
              </CardContent>
            </Card>
          );
        })}
      </Box>
      <Box sx={{ display: { xs: 'none', xl: 'block' }, minWidth: 0, width: '100%' }}>
        <TableContainer sx={{ maxHeight: 420, width: '100%', overflowX: 'auto' }}>
          <Table stickyHeader size="small" aria-label="Logical database statistics" sx={{ minWidth: 1200 }}>
            <TableHead>
              <TableRow>
                <TableCell>Database</TableCell>
                <TableCell>Scope</TableCell>
                <TableCell align="right">Collections</TableCell>
                <TableCell align="right">Documents</TableCell>
                <TableCell align="right">Medical records</TableCell>
                <TableCell align="right">Unique customers</TableCell>
                <TableCell align="right">Registered customers</TableCell>
                <TableCell align="right">Data size</TableCell>
                <TableCell align="right">Storage size</TableCell>
                <TableCell align="right">Index size</TableCell>
                <TableCell>Connection</TableCell>
                <TableCell align="right">Response</TableCell>
                <TableCell>Last modified</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.name} hover>
                  <TableCell sx={{ fontWeight: 600 }}>{row.name}</TableCell>
                  <TableCell>{row.careArea}</TableCell>
                  <TableCell align="right">{metricValue(row.collectionCount, 'collectionCount', row)}</TableCell>
                  <TableCell align="right">{metricValue(row.documentCount, 'documentCount', row)}</TableCell>
                  <TableCell align="right">{metricValue(row.medicalRecordCount, 'medicalRecordCount', row)}</TableCell>
                  <TableCell align="right">{metricValue(row.uniqueCustomerCount, 'uniqueCustomerCount', row)}</TableCell>
                  <TableCell align="right">{metricValue(row.registeredCustomerCount, 'registeredCustomerCount', row)}</TableCell>
                  <TableCell align="right">{formatBytes(row.dataSizeBytes, 'dataSizeBytes', row)}</TableCell>
                  <TableCell align="right">{formatBytes(row.storageSizeBytes, 'storageSizeBytes', row)}</TableCell>
                  <TableCell align="right">{formatBytes(row.indexSizeBytes, 'indexSizeBytes', row)}</TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      color={row.connectionStatus === 'available' ? 'success' : 'error'}
                      label={row.connectionStatus}
                    />
                  </TableCell>
                  <TableCell align="right">
                    {row.responseTimeMs === null ? 'Unavailable' : `${row.responseTimeMs} ms`}
                  </TableCell>
                  <TableCell>{lastModifiedValue(row)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>
    </>
  );
}
