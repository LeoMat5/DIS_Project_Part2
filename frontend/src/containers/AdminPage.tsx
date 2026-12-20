import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { useNavigate } from 'react-router-dom';
import Brand from '../components/Brand';
import DataBaseSelector, { type DatabaseRecord } from '../components/admin/DataBaseSelector';

interface StatisticsResponse {
  generatedAt: string;
  databases: DatabaseRecord[];
}

interface ReplicaMember {
  hostname: string;
  port: number | null;
  state: string;
  health: number;
  uptimeSeconds: number | null;
  lastAppliedOperation: string | null;
  replicationLagSeconds: number | null;
}

interface ReplicationResponse {
  replicaSets: Array<{
    replicaSet: string;
    connectionStatus: 'available' | 'unavailable';
    configuredMembers: number | null;
    healthyMembers: number | null;
    primaryAvailable: boolean | null;
    availability: 'healthy' | 'degraded' | 'unavailable';
    members: ReplicaMember[];
  }>;
}

interface PartitionResponse {
  partitionCount: number | null;
  medicalRecordCount: number | null;
  adultRecordCount: number | null;
  minorRecordCount: number | null;
  adultCustomerCount: number | null;
  minorCustomerCount: number | null;
  partitions: Array<{
    name: string;
    ageGroup: 'adult' | 'minor';
    month: string;
    documentCount: number | null;
  }>;
  unavailable: boolean;
}

interface ShardingResponse {
  availability: 'available' | 'partial' | 'unavailable';
  totalMedicalRecordCount: number | null;
  shards: Array<{
    shardName: string;
    healthcareRegion: string;
    documentCount: number | null;
    distributionPercentage: number | null;
  }>;
}

interface DuplicateIdsByDatabase {
  database: string;
  duplicateIdGroups: number | null;
  duplicateExtraDocuments: number | null;
}

interface IntegrityResponse {
  databaseAvailability: Record<string, boolean>;
  duplicateMedicalRecordIdsWithinDatabase: DuplicateIdsByDatabase[];
  duplicateMedicalRecordIdsAcrossDatabases: number | null;
  duplicateMedicalRecordDocumentsWithinDatabases: number | null;
  medicalRecordsReferencingNonexistentCustomers: number | null;
  customersWithRecordsInMultipleCareAreas: number | null;
  registeredCustomersWithoutMedicalRecords: number | null;
  medicalRecordsMissingRequiredFields: number | null;
  invalidMedicalRecords: number | null;
  totalUniqueMedicalRecords: number | null;
  totalUniqueCustomersWithMedicalRecords: number | null;
  totalMedicalRecordDocuments: number | null;
  notes: {
    replicaSetMembersCountedOnce: boolean;
    duplicateDefinition: string;
    multiCareAreaDefinition: string;
    missingAndInvalidMayOverlap: boolean;
  };
}

interface RequestResult<T> {
  data: T | null;
  error: string | null;
}

// Time the page refresh the data (30s)
const REFRESH_INTERVAL_MS = 30_000;

// Sends an authenticated request to protected admin endpoints
// and handles authentication, authorization and HTTP errors.
async function request<T>(url: string, token: string): Promise<T> {
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error('Admin authorization failed. Sign in with an admin account.');
    }
    throw new Error(`Request failed (${response.status}).`);
  }
  return response.json() as Promise<T>;
}

// Wraps the API request and returns either the response data
// or an error message without throwing an exception.
async function requestResult<T>(url: string, token: string): Promise<RequestResult<T>> {
  try {
    return { data: await request<T>(url, token), error: null };
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : 'Request failed.',
    };
  }
}

// Name reflects functionality
function displayMetric(value: number | null | undefined): string {
  return value === null || value === undefined ? 'Unavailable' : value.toLocaleString();
}

// Name reflects functionality
function metricColor(value: number | null, warnWhenPositive = true): 'success' | 'warning' | 'default' {
  if (value === null) return 'default';
  return warnWhenPositive && value > 0 ? 'warning' : 'success';
}

// Name reflects functionality
function roleCount(database: DatabaseRecord | undefined, role: string): number | null {
  return database?.userCountByRole?.find((item) => item.role === role)?.count ?? null;
}

// Name reflects functionality
function replicationStateColor(state: string): string {
  if (state === 'PRIMARY') return 'primary.main';
  if (state === 'SECONDARY') return '#64b5f6';
  if (state === 'DOWN' || state === 'REMOVED') return 'error.main';
  return 'warning.main';
}


export default function AdminPageContainer() {
  const navigate = useNavigate();
  const [token] = useState(() => localStorage.getItem('token'));
  const [statistics, setStatistics] = useState<StatisticsResponse | null>(null);
  const [replication, setReplication] = useState<ReplicationResponse | null>(null);
  const [partitions, setPartitions] = useState<PartitionResponse | null>(null);
  const [sharding, setSharding] = useState<ShardingResponse | null>(null);
  const [integrity, setIntegrity] = useState<IntegrityResponse | null>(null);
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('token')));

  // Fetches and refreshes admin statistics, replication status and data integrity
  // concurrently while preventing overlapping requests and updates after unmounting.
  useEffect(() => {
    let active = true;
    if (!token) return () => { active = false; };

    let refreshing = false;
    const refresh = async () => {
      if (!active || refreshing) return;
      refreshing = true;
      try {
        const [statisticsResult, replicationResult, integrityResult, partitionResult, shardingResult] = await Promise.all([
          requestResult<StatisticsResponse>('/api/admin/statistics', token),
          requestResult<ReplicationResponse>('/api/admin/replication', token),
          requestResult<IntegrityResponse>('/api/admin/integrity', token),
          requestResult<PartitionResponse>('/api/admin/partitions', token),
          requestResult<ShardingResponse>('/api/admin/sharding', token),
        ]);
        if (!active) return;
        setStatistics(statisticsResult.data);
        setReplication(replicationResult.data);
        setIntegrity(integrityResult.data);
        setPartitions(partitionResult.data);
        setSharding(shardingResult.data);
        setErrors({
          statistics: statisticsResult.error,
          replication: replicationResult.error,
          integrity: integrityResult.error,
          partitions: partitionResult.error,
          sharding: shardingResult.error,
        });
        setLoading(false);
      } finally {
        refreshing = false;
      }
    };

    // Refreshes the data presented in teh view.
    void refresh();
    const intervalId = window.setInterval(() => { void refresh(); }, REFRESH_INTERVAL_MS);

    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [token]);

  // Separates the logical databases and calculates availability summaries.
  const loginDatabase = statistics?.databases.find((database) => database.name === 'loginDB');
  const medicalDatabase = statistics?.databases.find((database) => database.name === 'medicalDB');
  const totalMedicalRecords = medicalDatabase?.medicalRecordCount ?? null;
  const availableDatabases = statistics?.databases.filter(
    (database) => database.connectionStatus === 'available',
  ).length ?? null;
  const healthyReplicaSets = replication?.replicaSets.filter((set) => set.availability === 'healthy').length ?? null;

  // Prepares dashboard summary cards using aggregated database statistics
  // and dynamically assigns colors based on availability and health.
  const summaryCards = [
    {
      label: 'Registered customers',
      value: displayMetric(loginDatabase?.registeredCustomerCount),
      detail: 'loginDB customer records',
      color: loginDatabase?.registeredCustomerCount === null || !loginDatabase
        ? 'default'
        : 'primary',
    },
    {
      label: 'Medical records',
      value: displayMetric(totalMedicalRecords),
      detail: 'All age and monthly partitions via mongos',
      color: totalMedicalRecords === null ? 'default' : 'primary',
    },
    {
      label: 'Logical databases',
      value: displayMetric(statistics?.databases.length ?? null),
      detail: 'loginDB and medicalDB',
      color: 'primary',
    },
    {
      label: 'Regional replica sets',
      value: displayMetric(replication?.replicaSets.length ?? null),
      detail: 'husRS and ekarjalaRS',
      color: 'primary',
    },
    {
      label: 'Database availability',
      value: availableDatabases === null ? 'Unavailable' : `${availableDatabases} / 2`,
      detail: 'Logical databases online',
      color: availableDatabases === null ? 'default' : availableDatabases === 2 ? 'success' : 'warning',
    },
    {
      label: 'Replication health',
      value: healthyReplicaSets === null ? 'Unavailable' : `${healthyReplicaSets} / 2 healthy`,
      detail: 'Replica set health checked independently',
      color: healthyReplicaSets === 2 ? 'success' : healthyReplicaSets === null ? 'default' : 'warning',
    },
  ] as const;

  // Prepares data integrity cards to display duplicates, orphan records,
  // missing fields and cross-regional customer statistics.
  const integrityCards = integrity ? [
    { label: 'Duplicate IDs in HUS records', value: integrity.duplicateMedicalRecordIdsWithinDatabase.find((item) => item.database === 'husDB')?.duplicateIdGroups ?? null },
    { label: 'Duplicate IDs in eKarjala records', value: integrity.duplicateMedicalRecordIdsWithinDatabase.find((item) => item.database === 'eKarjalaDB')?.duplicateIdGroups ?? null },
    { label: 'Duplicate extra documents', value: integrity.duplicateMedicalRecordDocumentsWithinDatabases },
    { label: 'IDs duplicated across care areas', value: integrity.duplicateMedicalRecordIdsAcrossDatabases },
    { label: 'Orphan medical records', value: integrity.medicalRecordsReferencingNonexistentCustomers },
    { label: 'Customers in both care areas', value: integrity.customersWithRecordsInMultipleCareAreas, informational: true },
    { label: 'Customers without records', value: integrity.registeredCustomersWithoutMedicalRecords, informational: true },
    { label: 'Records missing required fields', value: integrity.medicalRecordsMissingRequiredFields },
    { label: 'Invalid medical records', value: integrity.invalidMedicalRecords },
    { label: 'Unique medical records', value: integrity.totalUniqueMedicalRecords, informational: true },
    { label: 'Unique customers with records', value: integrity.totalUniqueCustomersWithMedicalRecords, informational: true },
  ] : [];

  // Displays API errors or authentication instructions
  // depending on whether an authentication token is available.
  const visibleErrors = token ? errors : {
    statistics: 'Sign in with an admin account to view dashboard statistics.',
    replication: 'Sign in with an admin account to view replication status.',
    integrity: 'Sign in with an admin account to view data integrity.',
    partitions: 'Sign in with an admin account to view medical record partitions.',
    sharding: 'Sign in with an admin account to view shard distribution.',
  };

  return (
    <main className="workspace">
      <Box component="aside" className="sidebar" sx={{ boxSizing: 'border-box', maxWidth: '100%' }}>
        <button className="brand-button" onClick={() => window.location.assign('/home')} aria-label="Go to home">
          <Brand compact />
        </button>
        <nav aria-label="Admin navigation">
          <button className="active" type="button">Statistics</button>
          <button type="button" onClick={() => navigate('/home')}>Logout</button>
        </nav>
      </Box>
      <Box className="workspace__content" sx={{ minWidth: 0, boxSizing: 'border-box' }}>
        <header className="workspace__title">
          <Box>
            <Typography component="h1" variant="h5" sx={{ fontWeight: 700, margin: 0 }}>
              Admin dashboard
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 0.5 }}>
              Distributed database status and aggregated integrity metrics
            </Typography>
          </Box>
        </header>

        {loading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
            <CircularProgress aria-label="Loading dashboard" />
          </Box>
        )}

        {!loading && (
          <>
            {Object.entries(visibleErrors).filter(([, error]) => error).map(([section, error]) => (
              <Alert key={section} severity="warning" sx={{ mb: 1 }}>
                {section}: {error}
              </Alert>
            ))}

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: 2, minWidth: 0 }}>
              {summaryCards.map((card) => (
                <Card key={card.label} variant="outlined">
                  <CardContent sx={{ display: 'flex', flexDirection: 'column', minHeight: 112, gap: 1 }}>
                    <Typography color="text.secondary" variant="body2" sx={{ fontWeight: 700 }}>
                      {card.label}
                    </Typography>
                    <Typography color="text.secondary" variant="caption" sx={{ flexGrow: 1 }}>
                      {card.detail}
                    </Typography>
                    <Box sx={{ display: 'flex', justifyContent: 'center', mt: 'auto' }}>
                      <Chip label={card.value} color={card.color} />
                    </Box>
                  </CardContent>
                </Card>
              ))}
            </Box>

            <Box sx={{ mt: 3 }}>
              {statistics ? (
                <>
                  <DataBaseSelector records={statistics.databases} />
                  <Paper variant="outlined" sx={{ p: 2, mt: 2, minWidth: 0 }}>
                    <Typography variant="h6" sx={{ mb: 1, fontWeight: 700 }}>Customers and staff by role</Typography>
                    {loginDatabase?.userCountByRole ? (
                      loginDatabase.userCountByRole.length ? (
                        <TableContainer>
                          <Table size="small" aria-label="User count by access role">
                            <TableHead>
                              <TableRow><TableCell>Role</TableCell><TableCell align="right">Users</TableCell></TableRow>
                            </TableHead>
                            <TableBody>
                              <TableRow>
                                <TableCell sx={{ fontWeight: 700 }}>Customers</TableCell>
                                <TableCell align="right">{displayMetric(roleCount(loginDatabase, 'Customers'))}</TableCell>
                              </TableRow>
                              {[
                                { label: 'Adults (current)', role: 'Adults' },
                                { label: 'Minors (current)', role: 'Minors' },
                              ].map(({ label, role }) => (
                                <TableRow key={role}>
                                  <TableCell sx={{ pl: 4 }}>{label}</TableCell>
                                  <TableCell align="right">{displayMetric(roleCount(loginDatabase, role))}</TableCell>
                                </TableRow>
                              ))}
                              <TableRow>
                                <TableCell sx={{ pl: 4 }}>Customers with adult-age records</TableCell>
                                <TableCell align="right">{displayMetric(partitions?.adultCustomerCount)}</TableCell>
                              </TableRow>
                              <TableRow>
                                <TableCell sx={{ pl: 4 }}>Customers with minor-age records</TableCell>
                                <TableCell align="right">{displayMetric(partitions?.minorCustomerCount)}</TableCell>
                              </TableRow>
                              <TableRow>
                                <TableCell sx={{ fontWeight: 700 }}>Staff</TableCell>
                                <TableCell align="right">{displayMetric(roleCount(loginDatabase, 'Staff'))}</TableCell>
                              </TableRow>
                              {['Admins', 'Doctors', 'Nurses'].map((role) => (
                                <TableRow key={role}>
                                  <TableCell sx={{ pl: 4 }}>{role}</TableCell>
                                  <TableCell align="right">{displayMetric(roleCount(loginDatabase, role))}</TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </TableContainer>
                      ) : (
                        <Typography color="text.secondary">No role counts are available.</Typography>
                      )
                    ) : (
                      <Typography color="text.secondary">User role counts are unavailable.</Typography>
                    )}
                    <Typography color="text.secondary" variant="caption" sx={{ display: 'block', mt: 1 }}>
                      Current age groups use date of birth. Record-based counts reflect age when medical records were created; minor medical records: {displayMetric(partitions?.minorRecordCount)}. Authors with “Dr” in their name count as Doctors; other distinct authors count as Nurses. Staff totals include admins and these authors. Staff totals include admins and these authors.
                    </Typography>
                  </Paper>
                </>
              ) : (
                <Alert severity="error">Database statistics could not be loaded.</Alert>
              )}
            </Box>

            <Paper variant="outlined" sx={{ p: 2, mt: 3, minWidth: 0 }}>
              <Typography variant="h6" sx={{ mb: 1, fontWeight: 700 }}>Replication monitoring</Typography>
              {replication ? (
                <Box sx={{ display: 'grid', gap: 2 }}>
                  {replication.replicaSets.map((replicaSet) => (
                    <Paper key={replicaSet.replicaSet} variant="outlined" sx={{ p: 1.5, minWidth: 0 }}>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mb: 1 }}>
                        <Typography sx={{ fontWeight: 700 }}>{replicaSet.replicaSet}</Typography>
                        <Chip
                          size="small"
                          label={`Connection ${replicaSet.connectionStatus}`}
                          color={replicaSet.connectionStatus === 'available' ? 'success' : 'error'}
                        />
                        <Chip
                          size="small"
                          label={`Members: ${displayMetric(replicaSet.healthyMembers)} / ${displayMetric(replicaSet.configuredMembers)} healthy`}
                          color={replicaSet.availability === 'healthy' ? 'success' : replicaSet.availability === 'degraded' ? 'warning' : 'default'}
                        />
                        <Chip
                          size="small"
                          label={replicaSet.primaryAvailable === null
                            ? 'Primary unknown'
                            : replicaSet.primaryAvailable ? 'Primary available' : 'No Primary available'}
                          color={replicaSet.primaryAvailable === true ? 'success' : 'warning'}
                        />
                      </Box>
                      {replicaSet.members.length === 0 ? (
                        <Typography color="text.secondary">Replica member status is unavailable.</Typography>
                      ) : (
                        <TableContainer sx={{ width: '100%', overflowX: 'auto' }}>
                          <Table size="small" aria-label={`${replicaSet.replicaSet} members`} sx={{ minWidth: 850 }}>
                            <TableHead>
                              <TableRow>
                                <TableCell>Member</TableCell>
                                <TableCell>State</TableCell>
                                <TableCell align="right">Health</TableCell>
                                <TableCell align="right">Uptime</TableCell>
                                <TableCell align="right">Replication lag</TableCell>
                                <TableCell>Last applied operation</TableCell>
                              </TableRow>
                            </TableHead>
                            <TableBody>
                              {replicaSet.members.map((member) => (
                                <TableRow key={`${member.hostname}:${member.port ?? 'unknown'}`}>
                                  <TableCell>{member.hostname}:{member.port ?? 'unknown'}</TableCell>
                                  <TableCell>
                                    <Typography component="span" sx={{ color: replicationStateColor(member.state), fontWeight: 700 }}>
                                      {member.state}
                                    </Typography>
                                  </TableCell>
                                  <TableCell align="right">{member.health === 1 ? 'Healthy' : 'Unhealthy'}</TableCell>
                                  <TableCell align="right">
                                    {member.uptimeSeconds === null ? 'Unavailable' : `${member.uptimeSeconds.toLocaleString()} s`}
                                  </TableCell>
                                  <TableCell align="right">
                                    {member.replicationLagSeconds === null
                                      ? 'Unavailable'
                                      : `${member.replicationLagSeconds.toFixed(3)} s`}
                                  </TableCell>
                                  <TableCell>
                                    {member.lastAppliedOperation
                                      ? new Date(member.lastAppliedOperation).toLocaleString()
                                      : 'Unavailable'}
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </TableContainer>
                      )}
                    </Paper>
                  ))}
                </Box>
              ) : (
                <Typography color="text.secondary">Replication status is unavailable.</Typography>
              )}
            </Paper>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' }, gap: 2, mt: 3, minWidth: 0 }}>
              <Paper variant="outlined" sx={{ p: 2, minWidth: 0 }}>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 1, mb: 1 }}>
                  <Typography variant="h6" sx={{ fontWeight: 700 }}>Sharding distribution</Typography>
                  <Chip
                    size="small"
                    label={`Shard availability: ${sharding?.availability ?? 'unavailable'}`}
                    color={sharding?.availability === 'available' ? 'success' : sharding?.availability === 'partial' ? 'warning' : 'default'}
                  />
                  <Chip
                    size="small"
                    label={`Shard documents: ${displayMetric(sharding?.totalMedicalRecordCount)}`}
                    variant="outlined"
                  />
                </Box>
                <Typography color="text.secondary" variant="body2" sx={{ mb: 1.5 }}>
                  Per-shard collection statistics from the mongos cluster; replica members are not counted as separate records.
                </Typography>
                {!sharding || sharding.availability === 'unavailable' ? (
                  <Typography color="text.secondary">Shard distribution is unavailable.</Typography>
                ) : (
                  <>
                    {sharding.availability === 'partial' && (
                      <Alert severity="warning" sx={{ mb: 1 }}>Some shard statistics could not be collected.</Alert>
                    )}
                    <TableContainer sx={{ width: '100%', overflowX: 'auto' }}>
                      <Table size="small" aria-label="Physical document distribution by shard">
                        <TableHead>
                          <TableRow>
                            <TableCell>Shard</TableCell>
                            <TableCell>Healthcare region</TableCell>
                            <TableCell align="right">Documents</TableCell>
                            <TableCell align="right">Distribution</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {sharding.shards.map((shard) => (
                            <TableRow key={shard.shardName}>
                              <TableCell>{shard.shardName}</TableCell>
                              <TableCell>{shard.healthcareRegion}</TableCell>
                              <TableCell align="right">{displayMetric(shard.documentCount)}</TableCell>
                              <TableCell align="right">
                                {shard.distributionPercentage === null
                                  ? 'Unavailable'
                                  : `${shard.distributionPercentage.toFixed(1)}%`}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </>
                )}
              </Paper>

              <Paper variant="outlined" sx={{ p: 2, minWidth: 0 }}>
                <Typography variant="h6" sx={{ mb: 1, fontWeight: 700 }}>Age and monthly partitions</Typography>
                {partitions ? (
                  <>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 1.5 }}>
                      <Chip label={`Partitions: ${displayMetric(partitions.partitionCount)}`} variant="outlined" />
                      <Chip label={`Adult: ${displayMetric(partitions.adultRecordCount)}`} />
                      <Chip label={`Minor: ${displayMetric(partitions.minorRecordCount)}`} />
                      <Chip label={`Total: ${displayMetric(partitions.medicalRecordCount)}`} color="primary" />
                    </Box>
                    {partitions.partitions.length === 0 ? (
                      <Typography color="text.secondary">
                        {partitions.unavailable ? 'Partition data is unavailable.' : 'No medical record partitions exist.'}
                      </Typography>
                    ) : (
                      <TableContainer sx={{ maxHeight: 320, width: '100%', overflowX: 'auto' }}>
                        <Table size="small" stickyHeader aria-label="Medical record counts by partition">
                          <TableHead>
                            <TableRow>
                              <TableCell>Partition</TableCell>
                              <TableCell>Age group</TableCell>
                              <TableCell>Month</TableCell>
                              <TableCell align="right">Documents</TableCell>
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {partitions.partitions.map((partition) => (
                              <TableRow key={partition.name}>
                                <TableCell>{partition.name}</TableCell>
                                <TableCell>{partition.ageGroup}</TableCell>
                                <TableCell>{partition.month}</TableCell>
                                <TableCell align="right">{displayMetric(partition.documentCount)}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </TableContainer>
                    )}
                  </>
                ) : (
                  <Typography color="text.secondary">Partition statistics are unavailable.</Typography>
                )}
              </Paper>
            </Box>

            <Paper variant="outlined" sx={{ p: 2, mt: 3, minWidth: 0 }}>
              <Typography variant="h6" sx={{ mb: 1, fontWeight: 700 }}>Data integrity</Typography>
              {integrity ? (
                <>
                  <Typography color="text.secondary" variant="body2" sx={{ mb: 2 }}>
                    Records are read through mongos across all age/month partitions. Repeated IDs are assessed across healthcare regions, not physical replica copies.
                  </Typography>
                  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: 1.5 }}>
                    {integrityCards.map((metric) => (
                      <Card key={metric.label} variant="outlined">
                        <CardContent sx={{ display: 'flex', flexDirection: 'column', minHeight: 112, gap: 1 }}>
                          <Typography color="text.secondary" variant="body2" sx={{ fontWeight: 700, flexGrow: 1 }}>
                            {metric.label}
                          </Typography>
                          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 'auto' }}>
                            <Chip
                              label={displayMetric(metric.value)}
                              color={metricColor(metric.value, !('informational' in metric && metric.informational))}
                            />
                          </Box>
                        </CardContent>
                      </Card>
                    ))}
                  </Box>
                  <Typography color="text.secondary" variant="caption" sx={{ display: 'block', mt: 2 }}>
                    Missing-required-field and invalid-record counts may overlap. Customers with records in multiple care areas are reported for information, not treated as an error.
                  </Typography>
                </>
              ) : (
                <Typography color="text.secondary">Integrity metrics are unavailable.</Typography>
              )}
            </Paper>
          </>
        )}
      </Box>
    </main>
  );
}
