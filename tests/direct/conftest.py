"""Windows-safe helpers for GenLayer direct mode."""

import os
import tempfile

from gltest.direct import loader
from gltest.direct.vm import VMContext


def _windows_safe_message_injection(vm):
    try:
        from genlayer.py import calldata
        from genlayer.py.types import Address
    except ImportError:
        return

    def as_address(value):
        return Address(value) if isinstance(value, bytes) else value

    message_data = {
        "contract_address": as_address(vm._contract_address),
        "sender_address": as_address(vm.sender),
        "origin_address": as_address(vm.origin),
        "stack": [],
        "value": vm._value,
        "datetime": vm._datetime,
        "is_init": False,
        "chain_id": vm._chain_id,
        "entry_kind": 0,
        "entry_data": b"",
        "entry_stage_data": None,
    }
    fd, path = tempfile.mkstemp()
    try:
        os.write(fd, calldata.encode(message_data))
        os.lseek(fd, 0, os.SEEK_SET)
        vm._original_stdin_fd = os.dup(0)
        os.dup2(fd, 0)
        paths = getattr(vm, "_second_reading_temp_paths", [])
        paths.append(path)
        vm._second_reading_temp_paths = paths
    finally:
        os.close(fd)


_original_cleanup = VMContext._cleanup_after_deactivate


def _cleanup_with_deferred_temp_files(vm):
    _original_cleanup(vm)
    for path in getattr(vm, "_second_reading_temp_paths", []):
        try:
            os.unlink(path)
        except FileNotFoundError:
            pass
    vm._second_reading_temp_paths = []


loader._inject_message_to_fd0 = _windows_safe_message_injection
VMContext._cleanup_after_deactivate = _cleanup_with_deferred_temp_files

